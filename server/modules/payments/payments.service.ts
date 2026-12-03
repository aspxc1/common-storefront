import type { Db } from "../../db/index.ts";
import type { SessionUser } from "../auth/session.ts";
import type { OrderDto } from "../orders/orders.service.ts";
import type { PaymentProvider } from "./provider.ts";
import { serializeOrder } from "../orders/orders.service.ts";
import { and, eq, gt, inArray} from "drizzle-orm";
import { orderItems, orders, paymentEvents, paymentSessions, stockReservations, variants} from "../../db/schema.ts";
import { AppError } from "../../errors.ts";

export interface PaymentSessionDto {
  id: string;
  orderId: string;
  provider: string;
  providerSessionId: string;
  status: string;
  amountCents: number;
  currency: string;
  checkoutUrl: string;
}

export interface WebhookProcessResult {
  ok: true;
  deduplicated: boolean;
}

/** Check whether an error (or Drizzle's wrapped cause) is a Postgres 23505 unique violation. */
export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const directCode = (err as { code?: unknown }).code;
  if (directCode === "23505") {
    return true;
  }
  const cause = (err as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    return (cause as { code?: unknown }).code === "23505";
  }
  return false;
}

/** Project a `payment_sessions` DB row into the API response shape. */
export function serializePaymentSession(
  row: typeof paymentSessions.$inferSelect,
): PaymentSessionDto {
  return {
    id: row.id,
    orderId: row.orderId,
    provider: row.provider,
    providerSessionId: row.providerSessionId,
    status: row.status,
    amountCents: row.amountCents,
    currency: row.currency,
    checkoutUrl: row.checkoutUrl,
  };
}


export async function startPaymentSession(
  _db: Db,
  _provider: PaymentProvider,
  _actor: SessionUser,
  _orderId: string,
): Promise<PaymentSessionDto> {

  const rows = await _db.select().from(orders).where(and(eq(orders.id, _orderId), eq(orders.userId, _actor.id))).limit(1);
  if (rows.length === 0) {
    throw new AppError(404, "NOT_FOUND", "Order not found");
  }
  const order = rows[0];
  if (order.paymentStatus === "paid" || order.fulfillmentStatus === "cancelled") {
    throw new AppError(409, "CONFLICT", "Order is already paid or cancelled");
  }
  if (!order.reservationExpiresAt || order.reservationExpiresAt <= new Date()) {
    throw new AppError(409, "CONFLICT", "Stock reservation has expired");
  }

  const Sessions = await _db.select().from(paymentSessions).where(and(eq(paymentSessions.orderId, _orderId), eq(paymentSessions.status, "open"))).limit(1);
    if (Sessions.length > 0) {
        return serializePaymentSession(Sessions[0]);
    }
    else{
      const Session = await _provider.createSession({ orderId: _orderId, amountCents: order.totalCents, currency: "USD" });
      const inserted = await _db.insert(paymentSessions).values({
        id: Session.providerSessionId,
        orderId: _orderId,
        provider: _provider.name,
        providerSessionId: Session.providerSessionId,
        status: "open",
        amountCents: order.totalCents,
        currency: "USD",
        checkoutUrl: Session.checkoutUrl
      }).returning();

      await _db.update(orders).set({ paymentStatus: "pending", updatedAt: new Date() }).where(eq(orders.id, _orderId));

      return serializePaymentSession(inserted[0]);
    }
}


export async function cancelUnpaidOrder(
  _db: Db,
  _provider: PaymentProvider,
  _actor: SessionUser,
  _orderId: string,
): Promise<OrderDto> {

    const result = await _db.transaction(async (tx) => {


      const rows = await tx.select().from(orders).where(and(eq(orders.id, _orderId), eq(orders.userId, _actor.id))).limit(1).for("update");
      if (rows.length === 0) {
        throw new AppError(404, "NOT_FOUND", "Order not found");
      }

      const order = rows[0];
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, _orderId));
      if (order.paymentStatus === "paid") {
        throw new AppError(409, "CONFLICT", "Order is already paid");
      }

      if (order.fulfillmentStatus === "cancelled") {
        return {order : serializeOrder(order, items), Id : null};
      }

      await tx.update(stockReservations).set({ status: "released" }).where(and(eq(stockReservations.orderId, _orderId), eq(stockReservations.status, "active")));
      const sessions = await tx.update(paymentSessions).set({ status: "cancelled", updatedAt: new Date() }).where(and(eq(paymentSessions.orderId, _orderId), eq(paymentSessions.status, "open"))).returning();
      const now = new Date();
      const nextTimeline = [
        ...order.timeline,
        { title: "Order cancelled", date: now.toISOString() },
      ];
      const updated = await tx.update(orders).set({ paymentStatus: "unpaid", fulfillmentStatus: "cancelled", reservationExpiresAt: null, updatedAt: now, timeline: nextTimeline }).where(eq(orders.id, _orderId)).returning();
      const sessionId = sessions[0]?.providerSessionId ?? null;

      return { order : serializeOrder(updated[0], items), Id : sessionId };
    });
    if (result.Id) await _provider.cancelSession(result.Id);
    return result.order;
}


export async function handlePaymentWebhook(
  _db: Db,
  _provider: PaymentProvider,
  _rawBody: Buffer,
  _signatureHeader: string | undefined,
): Promise<WebhookProcessResult> {
  const event = _provider.verifyWebhook(_rawBody, _signatureHeader);
 try {
   const result = await _db.transaction(async (tx) => {
     const row = await tx.select().from(orders).where(eq(orders.id, event.orderId)).limit(1).for("update");
     if (row.length === 0) {
       throw new AppError(404, "NOT_FOUND", "Order not found");
     }
     if (event.amountCents !== row[0].totalCents || event.currency !== "USD") {
       throw new AppError(400, "VALIDATION", "Payment mismatch");
     }
     const order = row[0];
     await tx.insert(paymentEvents).values({
       eventId: event.eventId,
       provider: _provider.name,
       eventType: event.type,
       orderId: order.id,
       payload: event as unknown as Record<string, unknown>,
     });

     if (event.type === "payment_failed") {
         await tx.update(paymentSessions).set({ status: "failed", updatedAt: new Date() }).where(eq(paymentSessions.providerSessionId, event.sessionId));
            if (order.paymentStatus !== "paid") {
                await tx.update(orders).set({ paymentStatus: "failed", updatedAt: new Date() }).where(eq(orders.id, order.id));
            }
            return { deduplicated: false, needsLateRefund: false, timeline : order.timeline };
     }
     else {
       if (order.paymentStatus === "paid") {
         return {deduplicated: true, needsLateRefund: false, timeline : order.timeline};
       }
       const activeHolds = await tx.select().from(stockReservations).where(and(eq(stockReservations.orderId, order.id), eq(stockReservations.status, "active"), gt(stockReservations.expiresAt, (new Date()))));
       if (activeHolds.length > 0) {
         await tx.update(stockReservations).set({status: "consumed"}).where(and(eq(stockReservations.orderId, order.id), eq(stockReservations.status, "active"), gt(stockReservations.expiresAt, (new Date()))));
         const items = await tx
             .select()
             .from(orderItems)
             .where(eq(orderItems.orderId, order.id));
         const variantIds: string[] = [];
         for (const item of items)
           variantIds.push(item.variantId);
         const lockedVariants = await tx
             .select()
             .from(variants)
             .where(inArray(variants.id, variantIds))
             .orderBy(variants.id)
             .for("update");
         const variantMap = new Map<string, typeof variants.$inferSelect>();
         for (const variant of lockedVariants) {
              variantMap.set(variant.id, variant);
         }
            for (const item of items) {
                const variant = variantMap.get(item.variantId);
                if (variant){
                  await tx.update(variants).set({ onHand: Math.max(0 ,variant.onHand - item.qty) }).where(eq(variants.id, variant.id));
                }
            }
         const nextTimeline = [
           ...order.timeline,
           { title: "Payment received", date: new Date().toISOString() },
         ];
         await tx.update(orders).set({ paymentStatus: "paid", updatedAt: new Date(), timeline: nextTimeline, reservationExpiresAt : null }).where(eq(orders.id, order.id));
         await tx.update(paymentSessions).set({ status: "completed", updatedAt: new Date() }).where(eq(paymentSessions.providerSessionId, event.sessionId));
         return { deduplicated: false, needsLateRefund: false, timeline: nextTimeline };
       }
         else {
           await tx.update(orders).set({ refundStatus : "pending", updatedAt: new Date() }).where(eq(orders.id, order.id));
         await tx
             .update(paymentSessions)
             .set({ status: "completed", updatedAt: new Date() })
             .where(eq(paymentSessions.providerSessionId, event.sessionId));
           return { deduplicated: false, needsLateRefund: true, timeline: order.timeline };
       }
     }
   });
    if (result.needsLateRefund) {
      try{
        await _provider.refund({ orderId: event.orderId, providerSessionId: event.sessionId, amountCents: event.amountCents, currency: event.currency, reason: "Late capture after reservation expiry" })
        await _db
            .update(orders)
            .set({
              refundStatus: "succeeded",
              refundedCents: event.amountCents,
              timeline: [
                ...result.timeline,
                { title: "Late payment refunded", date: new Date().toISOString() },
              ],
              updatedAt: new Date(),
            })
            .where(eq(orders.id, event.orderId));
      }
      catch (err) {
        const nextTimeline = [
          ...result.timeline,
          { title: "Late payment refund failed", date: new Date().toISOString() },
        ];
        await _db.update(orders).set({ refundStatus : "failed", updatedAt: new Date(), timeline: nextTimeline }).where(eq(orders.id, event.orderId));
      }

    }
    return { ok: true, deduplicated: result.deduplicated};
 }
 catch(err) {
    if (isUniqueViolation(err)) {
        return { ok: true, deduplicated: true };
    }
    else{
        throw err;
    }
 }

}
