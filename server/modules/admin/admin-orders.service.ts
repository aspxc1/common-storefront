import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../db/index.js";
import {auditLog, orderItems, orders, paymentSessions, variants} from "../../db/schema.js";
import { AppError } from "../../errors.js";
import type { SessionUser } from "../auth/session.js";
import { serializeOrder, type OrderDto } from "../orders/orders.service.js";
import type { PaymentProvider } from "../payments/provider.js";

export const shipOrderSchema = z.object({
  tracking: z
    .string()
    .trim()
    .min(3, "Enter a valid tracking number.")
    .max(120),
});

export type ShipOrderInput = z.infer<typeof shipOrderSchema>;

export type DbTx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbLike = Db | DbTx;

/** Record an attributed staff action in `audit_log`. */
export async function writeAudit(
  dbOrTx: DbLike,
  actor: SessionUser,
  action: string,
  detail: string,
): Promise<void> {
  await dbOrTx.insert(auditLog).values({
    actorUserId: actor.id,
    actorName: actor.name,
    action,
    detail,
  });
}

/** Load an order's line items and project the canonical Order DTO. */
export async function loadOrderDto(
  dbOrTx: DbLike,
  orderRow: typeof orders.$inferSelect,
): Promise<OrderDto> {
  const itemRows = await dbOrTx
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderRow.id));

  return serializeOrder(orderRow, itemRows);
}

/** List all store orders for staff, newest first. */
export async function listAdminOrders(db: Db): Promise<OrderDto[]> {
  const orderRows = await db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt));

  if (orderRows.length === 0) {
    return [];
  }

  const orderIds: string[] = [];
  for (const row of orderRows) {
    orderIds.push(row.id);
  }

  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));

  const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const item of allItems) {
    const existing = itemsByOrder.get(item.orderId);
    if (existing) {
      existing.push(item);
    } else {
      itemsByOrder.set(item.orderId, [item]);
    }
  }

  const result: OrderDto[] = [];
  for (const row of orderRows) {
    result.push(serializeOrder(row, itemsByOrder.get(row.id) ?? []));
  }
  return result;
}

/** Load a single order by ID for admin inspection. */
export async function getAdminOrder(
  db: Db,
  orderId: string,
): Promise<OrderDto> {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Order not found.");
  }

  return await loadOrderDto(db, row);
}


export async function packOrder(
  _db: Db,
  _actor: SessionUser,
  _orderId: string,
): Promise<OrderDto> {
  return await _db.transaction(async (tx) => {
    const row = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, _orderId))
      .for("update")
      .limit(1);

    const order = row[0];
    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }
    if (order.paymentStatus !== "paid") {
      throw new AppError(409, "CONFLICT", "Order is not paid.");
    }
    if (order.fulfillmentStatus !== "pending") {
        throw new AppError(409, "CONFLICT", "Order is not pending.");
    }
    if (order.refundStatus !== "none") {
      throw new AppError(409, "CONFLICT", "Order is refunding.");
    }

    const now = new Date();
    const updated = await tx
      .update(orders)
      .set({
        fulfillmentStatus: "packing",
        timeline: [...order.timeline, { title: "Packing order", date: now.toISOString() }],
        updatedAt: now,
      })
      .where(eq(orders.id, _orderId))
      .returning();
    await writeAudit(tx, _actor, "order.pack", `Order ${_orderId} marked as packing.`);
    return await loadOrderDto(tx, updated[0]);

  });

}


export async function shipOrder(
  _db: Db,
  _actor: SessionUser,
  _orderId: string,
  _input: ShipOrderInput,
): Promise<OrderDto> {
  return await _db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, _orderId))
      .for("update")
      .limit(1);

    const order = rows[0];
    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }
    if (order.paymentStatus !== "paid") {
      throw new AppError(409, "CONFLICT", "Order is not paid.");
    }
    if (order.fulfillmentStatus !== "pending" && order.fulfillmentStatus !== "packing") {
      throw new AppError(409, "CONFLICT", "Order is not pending or packing.");
    }
    if (order.refundStatus !== "none") {
      throw new AppError(409, "CONFLICT", "Order is refunding.");
    }

    const now = new Date();
    const updated = await tx
      .update(orders)
      .set({
        fulfillmentStatus: "shipped",
        tracking: _input.tracking,
        timeline: [...order.timeline, { title: `Shipped (${_input.tracking})`, date: now.toISOString() }],
        updatedAt: now,
      })
      .where(eq(orders.id, _orderId))
      .returning();
    await writeAudit(tx, _actor, "order.ship", `Order ${_orderId} marked as shipped.`);
    return await loadOrderDto(tx, updated[0]);

  });

}


export async function deliverOrder(
  _db: Db,
  _actor: SessionUser,
  _orderId: string,
): Promise<OrderDto> {
    return await _db.transaction(async (tx) => {
        const rows = await tx.select().from(orders).where(eq(orders.id, _orderId)).for("update").limit(1);
        const order = rows[0];
        if (!order) {
            throw new AppError(404, "NOT_FOUND", "Order not found.");
        }
        if (order.paymentStatus !== "paid") {
            throw new AppError(409, "CONFLICT", "Order is not paid.");
        }
        if (order.fulfillmentStatus !== "shipped") {
            throw new AppError(409, "CONFLICT", "Order is not shipped.");
        }
        const updated = await tx.update(orders).set({
            fulfillmentStatus: "delivered",
            timeline: [...order.timeline, { title: "Delivered", date: new Date().toISOString() }],
            updatedAt: new Date(),
        }).where(eq(orders.id, _orderId)).returning();
        await writeAudit(tx, _actor, "order.deliver", `Order ${_orderId} marked as delivered.`);
        return await loadOrderDto(tx, updated[0]);
    });
}


export async function refundUnshippedOrder(
  _db: Db,
  _provider: PaymentProvider,
  _actor: SessionUser,
  _orderId: string,
): Promise<OrderDto> {
  const result = await _db.transaction(async (tx) => {
    const rows = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, _orderId))
        .for("update")
        .limit(1);

    const order = rows[0];
    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }
    if (order.paymentStatus !== "paid") {
      throw new AppError(409, "CONFLICT", "Order is not paid.");
    }
    if (order.fulfillmentStatus !== "pending" && order.fulfillmentStatus !== "packing") {
      throw new AppError(409, "CONFLICT", "Order is not pending or packing.");
    }
    if (order.refundStatus !== "none" && order.refundStatus !== "failed") {
      throw new AppError(409, "CONFLICT", "Order is already refunded.");
    }
    const now = new Date();
    await tx
      .update(orders)
      .set({ refundStatus: "pending", updatedAt: now })
      .where(eq(orders.id, _orderId));

    const paymentSessionRows = await tx
      .select()
      .from(paymentSessions)
      .where(eq(paymentSessions.orderId, _orderId))
      .orderBy(desc(paymentSessions.createdAt))
      .limit(1);

    return {
      order,
      providerSessionId: paymentSessionRows[0]?.providerSessionId ?? _orderId,
    };

  });
  try {
    await _provider.refund({
      orderId: _orderId,
      providerSessionId: result.providerSessionId,
      amountCents: result.order.totalCents,
      currency: "USD",
      reason: "Admin full refund",
    })
    return await _db.transaction(async (tx) => {
        const now = new Date();
        const rows = await tx.update(orders).set({
          refundStatus: "succeeded",
          paymentStatus: "refunded",
          refundedCents: result.order.totalCents,
          timeline: [
            ...result.order.timeline,
            { title: "Order refunded", date: now.toISOString() },
          ],
          updatedAt: now,
        }).where(eq(orders.id, _orderId)).returning()
        const updatedOrder = rows[0];
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, _orderId)).for("update");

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
          await tx.update(variants).set({ onHand: Math.max(0 ,variant.onHand + item.qty) }).where(eq(variants.id, variant.id));
        }
      }
      await writeAudit(tx, _actor, "order.refund", `Order ${_orderId} refunded.`);
      return await loadOrderDto(tx, updatedOrder);
    });
  } catch (err) {
    return await _db.transaction(async (tx) => {
        const rows = await tx.update(orders).set({
            refundStatus: "failed",
            timeline: [...result.order.timeline, { title: "Refund failed", date: new Date().toISOString() }],
            updatedAt: new Date(),
        }).where(eq(orders.id, _orderId)).returning();
        await writeAudit(tx, _actor, "order.refund_failed", `Order ${_orderId} refund failed.`);
        return await loadOrderDto(tx, rows[0]);
    });
  }
}

export async function reconcileOrder(
  _db: Db,
  _provider: PaymentProvider,
  _actor: SessionUser,
  _orderId: string,
): Promise<OrderDto> {
  const result = await _db.transaction(async (tx) => {
    const rows = await tx.select().from(orders).where(eq(orders.id, _orderId)).for("update").limit(1);
    if (rows.length === 0) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }
    const order = rows[0];
    if (order.refundStatus !== "failed") {
      throw new AppError(409, "CONFLICT", "Order is not in a failed refund state.");
    }

    const row = await tx.update(orders).set({refundStatus: "pending", updatedAt: new Date()}).where(eq(orders.id, _orderId)).returning();
    const paymentSessionRow = await tx.update(paymentSessions).set({updatedAt: new Date() }).where(eq(paymentSessions.orderId, _orderId)).returning();
    if (paymentSessionRow.length === 0) {
      throw new AppError(404, "NOT_FOUND", "Payment session not found.");
    }
    return { providerSessionId: paymentSessionRow[0].id, totalCents: order.totalCents, shouldRestock: order.paymentStatus === "paid", timeline : order.timeline };

  });
    try {
        await _provider.refund({
            orderId: _orderId,
            providerSessionId: result.providerSessionId,
            amountCents: result.totalCents,
            currency: "USD",
            reason: "Admin full refund",
        });
        return await _db.transaction(async (tx) => {
            const orderRow = await tx.update(orders).set({
                refundStatus: "succeeded",
                refundedCents: result.totalCents,
                timeline: [...result.timeline, { title: "Refund reconciled", date: new Date().toISOString() }],
                updatedAt: new Date(),
            }).where(eq(orders.id, _orderId)).returning();
            if (result.shouldRestock) {
                await tx.update(orders).set({ paymentStatus: "refunded" }).where(eq(orders.id, _orderId));
                const items = await tx
                    .select()
                    .from(orderItems)
                    .where(eq(orderItems.orderId, orderRow[0].id));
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
                        await tx.update(variants).set({ onHand: Math.max(0 ,variant.onHand + item.qty) }).where(eq(variants.id, variant.id));
                    }
                }
            }
            await writeAudit(tx, _actor, "order.reconcile", `Order ${_orderId} refund reconciled.`);
            return await loadOrderDto(tx, orderRow[0]);
        });
    } catch (err) {
        return await _db.transaction(async (tx) => {
            const rows = await tx.update(orders).set({refundStatus: "failed", updatedAt: new Date()}).where(eq(orders.id, _orderId)).returning();
            await writeAudit(tx, _actor, "order.reconcile_failed", `Order ${_orderId} refund reconciliation failed.`);
            return await loadOrderDto(tx, rows[0]);
        });
    }
}
