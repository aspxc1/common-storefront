import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../db/index.js";
import {
  orderItems,
  orders,
  products,
  stockReservations,
  variants,
  type OrderAddress,
  type OrderTimelineEntry,
} from "../../db/schema.js";
import { AppError } from "../../errors.js";
import type { SessionUser } from "../auth/session.js";

export const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
export const STANDARD_SHIPPING_CENTS = 500;
export const HOLD_DURATION_MS = 30 * 60 * 1000;
export const MAX_ITEM_QTY = 9;

type DbTx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbLike = Db | DbTx;

export const checkoutItemSchema = z.object({
  variantId: z.string().trim().min(1, "Variant ID is required.").max(120),
  qty: z
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(MAX_ITEM_QTY, `Maximum ${MAX_ITEM_QTY} units per item.`),
});

export const quoteCheckoutSchema = z.object({
  items: z
    .array(checkoutItemSchema)
    .min(1, "Add at least one item before checking out.")
    .max(50, "Too many distinct items in one order."),
});

export const orderAddressSchema = z.object({
  label: z.string().trim().max(80).default("Shipping"),
  name: z.string().trim().min(1, "Enter recipient full name.").max(120),
  line1: z.string().trim().min(1, "Enter street address.").max(200),
  city: z.string().trim().min(1, "Enter city.").max(100),
  postalCode: z.string().trim().min(1, "Enter postal code.").max(40),
  country: z.string().trim().min(1, "Enter country.").max(80),
});

export const createOrderSchema = z.object({
  items: z
    .array(checkoutItemSchema)
    .min(1, "Add at least one item before checking out.")
    .max(50, "Too many distinct items in one order."),
  address: orderAddressSchema,
  email: z
    .string()
    .trim()
    .email("Enter a valid contact email.")
    .max(255)
    .optional(),
  expectedTotal: z
    .number()
    .int("Expected total must be in whole cents.")
    .min(0, "Expected total cannot be negative."),
});

export type CheckoutItemInput = z.infer<typeof checkoutItemSchema>;
export type QuoteCheckoutInput = z.infer<typeof quoteCheckoutSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export interface QuoteLineDto {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  variant: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  available: number;
}

export interface QuoteDto {
  items: QuoteLineDto[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export interface OrderLineDto {
  id: string;
  productId: string;
  variantId: string;
  name: string;
  image: string;
  variant: string;
  qty: number;
  price: number;
}

export type OrderStatusDto =
  | "pending"
  | "processing"
  | "paid"
  | "packing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface OrderDto {
  id: string;
  date: string;
  status: OrderStatusDto;
  payment: "unpaid" | "pending" | "paid" | "failed" | "refunded";
  items: OrderLineDto[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  address: OrderAddress & { id: string; isDefault: boolean };
  email: string;
  tracking: string;
  refundStatus: "none" | "pending" | "failed" | "succeeded";
  refunded: number;
  timeline: OrderTimelineEntry[];
  reservationEnds?: number;
}

function isUniqueViolation(err: unknown): boolean {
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

function assertNoDuplicateVariants(items: CheckoutItemInput[]): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.variantId)) {
      throw new AppError(
        400,
        "VALIDATION",
        "Each variant may appear only once in checkout items.",
        { items: ["Duplicate variantId in checkout items."] },
      );
    }
    seen.add(item.variantId);
  }
}

function computeShippingCents(subtotalCents: number): number {
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  return STANDARD_SHIPPING_CENTS;
}

function computeRequestHash(
  input: CreateOrderInput,
  contactEmail: string,
): string {
  const sortedItems = [...input.items].sort((a, b) =>
    a.variantId.localeCompare(b.variantId),
  );
  const canonicalPayload = {
    items: sortedItems,
    address: {
      label: input.address.label || "Shipping",
      name: input.address.name,
      line1: input.address.line1,
      city: input.address.city,
      postalCode: input.address.postalCode,
      country: input.address.country,
    },
    email: contactEmail,
    expectedTotal: input.expectedTotal,
  };
  return createHash("sha256")
    .update(JSON.stringify(canonicalPayload))
    .digest("hex");
}

function deriveOrderStatus(row: typeof orders.$inferSelect): OrderStatusDto {
  if (row.refundedCents >= row.totalCents && row.totalCents > 0) {
    return "refunded";
  }
  if (row.fulfillmentStatus === "delivered") {
    return "delivered";
  }
  if (row.fulfillmentStatus === "shipped") {
    return "shipped";
  }
  if (row.fulfillmentStatus === "packing") {
    return "packing";
  }
  if (row.paymentStatus === "paid") {
    return "paid";
  }
  if (row.fulfillmentStatus === "cancelled") {
    return "cancelled";
  }
  if (row.paymentStatus === "pending") {
    return "processing";
  }
  return "pending";
}

function normalizePaymentStatus(
  value: string,
): "unpaid" | "pending" | "paid" | "failed" | "refunded" {
  if (value === "pending") return "pending";
  if (value === "paid") return "paid";
  if (value === "failed") return "failed";
  if (value === "refunded") return "refunded";
  return "unpaid";
}

function normalizeRefundStatus(
  value: string,
): "none" | "pending" | "failed" | "succeeded" {
  if (value === "pending") return "pending";
  if (value === "failed") return "failed";
  if (value === "succeeded") return "succeeded";
  return "none";
}

/** Project database order and item rows into the canonical Order DTO. */
export function serializeOrder(
  row: typeof orders.$inferSelect,
  itemRows: (typeof orderItems.$inferSelect)[],
): OrderDto {
  const items: OrderLineDto[] = [];
  for (const item of itemRows) {
    items.push({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      image: item.image,
      variant: item.variantLabel,
      qty: item.qty,
      price: item.unitPriceCents,
    });
  }

  const dto: OrderDto = {
    id: row.id,
    date: row.createdAt.toISOString(),
    status: deriveOrderStatus(row),
    payment: normalizePaymentStatus(row.paymentStatus),
    items,
    subtotal: row.subtotalCents,
    shipping: row.shippingCents,
    discount: row.discountCents,
    total: row.totalCents,
    address: {
      id: `addr-${row.id}`,
      label: row.address.label,
      name: row.address.name,
      line1: row.address.line1,
      city: row.address.city,
      postalCode: row.address.postalCode,
      country: row.address.country,
      isDefault: false,
    },
    email: row.email,
    tracking: row.tracking,
    refundStatus: normalizeRefundStatus(row.refundStatus),
    refunded: row.refundedCents,
    timeline: row.timeline,
  };

  if (
    row.reservationExpiresAt &&
    row.paymentStatus !== "paid" &&
    row.fulfillmentStatus === "pending"
  ) {
    dto.reservationEnds = row.reservationExpiresAt.getTime();
  }

  return dto;
}

/** Sum active unexpired stock holds for each variant ID. */
export async function getActiveReservedMap(
  dbOrTx: DbLike,
  variantIds: string[],
  now: Date = new Date(),
): Promise<Map<string, number>> {
  const reservedMap = new Map<string, number>();
  if (variantIds.length === 0) {
    return reservedMap;
  }

  const rows = await dbOrTx
    .select({
      variantId: stockReservations.variantId,
      reserved: sql<number>`coalesce(sum(${stockReservations.qty}), 0)::int`,
    })
    .from(stockReservations)
    .where(
      and(
        inArray(stockReservations.variantId, variantIds),
        eq(stockReservations.status, "active"),
        gt(stockReservations.expiresAt, now),
      ),
    )
    .groupBy(stockReservations.variantId);

  for (const row of rows) {
    reservedMap.set(row.variantId, Number(row.reserved));
  }
  return reservedMap;
}

async function loadOrderWithItems(
  dbOrTx: DbLike,
  orderRow: typeof orders.$inferSelect,
): Promise<OrderDto> {
  const itemRows = await dbOrTx
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderRow.id));

  return serializeOrder(orderRow, itemRows);
}

/** Calculate server-authoritative checkout pricing and verify live stock availability. */
export async function quoteCheckout(
  db: Db,
  input: QuoteCheckoutInput,
): Promise<QuoteDto> {
  assertNoDuplicateVariants(input.items);

  const now = new Date();
  const variantIds: string[] = [];
  for (const item of input.items) {
    variantIds.push(item.variantId);
  }

  const variantRows = await db
    .select()
    .from(variants)
    .where(inArray(variants.id, variantIds));

  const variantMap = new Map<string, typeof variants.$inferSelect>();
  const productIdSet = new Set<string>();
  for (const v of variantRows) {
    variantMap.set(v.id, v);
    productIdSet.add(v.productId);
  }

  const productIds = [...productIdSet];
  const productRows =
    productIds.length > 0
      ? await db
          .select()
          .from(products)
          .where(inArray(products.id, productIds))
      : [];

  const productMap = new Map<string, typeof products.$inferSelect>();
  for (const p of productRows) {
    productMap.set(p.id, p);
  }

  const reservedMap = await getActiveReservedMap(db, variantIds, now);

  const lines: QuoteLineDto[] = [];
  let subtotal = 0;

  for (const item of input.items) {
    const variant = variantMap.get(item.variantId);
    if (!variant) {
      throw new AppError(400, "VALIDATION", "Selected item no longer exists.", {
        items: [`Unknown variant: ${item.variantId}`],
      });
    }

    const product = productMap.get(variant.productId);
    if (!product || product.status !== "published") {
      throw new AppError(
        409,
        "OUT_OF_STOCK",
        `${product?.name ?? "Item"} is currently unavailable.`,
      );
    }

    const activeReserved = reservedMap.get(variant.id) ?? 0;
    const available = Math.max(0, variant.onHand - activeReserved);
    if (available < item.qty) {
      throw new AppError(
        409,
        "OUT_OF_STOCK",
        `Only ${available} unit(s) available for ${product.name} (${variant.color} / ${variant.size}).`,
      );
    }

    const unitPrice = variant.priceCents ?? product.priceCents;
    const lineTotal = unitPrice * item.qty;
    subtotal += lineTotal;

    lines.push({
      productId: product.id,
      variantId: variant.id,
      sku: variant.sku,
      name: product.name,
      variant: `${variant.color} / ${variant.size}`,
      qty: item.qty,
      unitPrice,
      lineTotal,
      available,
    });
  }

  const shipping = computeShippingCents(subtotal);
  const discount = 0;
  const total = subtotal - discount + shipping;

  return {
    items: lines,
    subtotal,
    discount,
    shipping,
    total,
  };
}

/**
 * Atomically lock requested variants, verify price and stock, create an order snapshot,
 * and place 30-minute stock reservations with idempotency protection.
 */
export async function createOrder(
  db: Db,
  actor: SessionUser,
  rawIdempotencyKey: string,
  input: CreateOrderInput,
): Promise<{ order: OrderDto; replayed: boolean }> {
  const idempotencyKey = rawIdempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > 128) {
    throw new AppError(
      400,
      "VALIDATION",
      "A valid Idempotency-Key header is required.",
      { idempotencyKey: ["Provide an Idempotency-Key between 1 and 128 characters."] },
    );
  }

  assertNoDuplicateVariants(input.items);

  const contactEmail = (input.email ?? actor.username).toLowerCase();
  const requestHash = computeRequestHash(input, contactEmail);

  const variantIds: string[] = [];
  for (const item of input.items) {
    variantIds.push(item.variantId);
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.userId, actor.id),
            eq(orders.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);

      const existing = existingRows[0];
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new AppError(
            422,
            "CONFLICT",
            "Idempotency-Key was already used with different order details.",
          );
        }
        const replayedOrder = await loadOrderWithItems(tx, existing);
        return { order: replayedOrder, replayed: true };
      }

      // Lock variants in deterministic ascending ID order to prevent deadlocks.
      const lockedVariants = await tx
        .select()
        .from(variants)
        .where(inArray(variants.id, variantIds))
        .orderBy(variants.id)
        .for("update");

      const variantMap = new Map<string, typeof variants.$inferSelect>();
      const productIdSet = new Set<string>();
      for (const v of lockedVariants) {
        variantMap.set(v.id, v);
        productIdSet.add(v.productId);
      }

      const productIds = [...productIdSet];
      const productRows =
        productIds.length > 0
          ? await tx
              .select()
              .from(products)
              .where(inArray(products.id, productIds))
          : [];

      const productMap = new Map<string, typeof products.$inferSelect>();
      for (const p of productRows) {
        productMap.set(p.id, p);
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + HOLD_DURATION_MS);
      const reservedMap = await getActiveReservedMap(tx, variantIds, now);

      const preparedItems: {
        productId: string;
        variantId: string;
        sku: string;
        name: string;
        image: string;
        variantLabel: string;
        qty: number;
        unitPriceCents: number;
      }[] = [];

      let subtotalCents = 0;

      for (const item of input.items) {
        const variant = variantMap.get(item.variantId);
        if (!variant) {
          throw new AppError(400, "VALIDATION", "Selected item no longer exists.", {
            items: [`Unknown variant: ${item.variantId}`],
          });
        }

        const product = productMap.get(variant.productId);
        if (!product || product.status !== "published") {
          throw new AppError(
            409,
            "OUT_OF_STOCK",
            `${product?.name ?? "Item"} is no longer available for purchase.`,
          );
        }

        const activeReserved = reservedMap.get(variant.id) ?? 0;
        const available = Math.max(0, variant.onHand - activeReserved);
        if (available < item.qty) {
          throw new AppError(
            409,
            "OUT_OF_STOCK",
            `Only ${available} unit(s) available for ${product.name} (${variant.color} / ${variant.size}).`,
          );
        }

        const unitPriceCents = variant.priceCents ?? product.priceCents;
        subtotalCents += unitPriceCents * item.qty;

        preparedItems.push({
          productId: product.id,
          variantId: variant.id,
          sku: variant.sku,
          name: product.name,
          image: product.image,
          variantLabel: `${variant.color} / ${variant.size}`,
          qty: item.qty,
          unitPriceCents,
        });
      }

      const shippingCents = computeShippingCents(subtotalCents);
      const discountCents = 0;
      const totalCents = subtotalCents - discountCents + shippingCents;

      if (totalCents !== input.expectedTotal) {
        throw new AppError(
          409,
          "PRICE_CHANGED",
          "Item prices changed while checking out. Please review the updated total.",
        );
      }

      const orderId = `CM-${randomUUID().slice(0, 8).toUpperCase()}`;
      const timeline: OrderTimelineEntry[] = [
        { title: "Order placed", date: now.toISOString() },
      ];

      const storedAddress: OrderAddress = {
        label: input.address.label || "Shipping",
        name: input.address.name,
        line1: input.address.line1,
        city: input.address.city,
        postalCode: input.address.postalCode,
        country: input.address.country,
      };

      const insertedOrderRows = await tx
        .insert(orders)
        .values({
          id: orderId,
          userId: actor.id,
          idempotencyKey,
          requestHash,
          email: contactEmail,
          address: storedAddress,
          subtotalCents,
          shippingCents,
          discountCents,
          totalCents,
          paymentStatus: "unpaid",
          fulfillmentStatus: "pending",
          refundStatus: "none",
          refundedCents: 0,
          tracking: "",
          timeline,
          reservationExpiresAt: expiresAt,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const itemValues: {
        orderId: string;
        productId: string;
        variantId: string;
        sku: string;
        name: string;
        image: string;
        variantLabel: string;
        qty: number;
        unitPriceCents: number;
      }[] = [];

      const reservationValues: {
        orderId: string;
        variantId: string;
        qty: number;
        status: string;
        expiresAt: Date;
      }[] = [];

      for (const line of preparedItems) {
        itemValues.push({
          orderId,
          ...line,
        });
        reservationValues.push({
          orderId,
          variantId: line.variantId,
          qty: line.qty,
          status: "active",
          expiresAt,
        });
      }

      const insertedItemRows = await tx
        .insert(orderItems)
        .values(itemValues)
        .returning();

      await tx.insert(stockReservations).values(reservationValues);

      return {
        order: serializeOrder(insertedOrderRows[0], insertedItemRows),
        replayed: false,
      };
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      const winnerRows = await db
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.userId, actor.id),
            eq(orders.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);

      const winner = winnerRows[0];
      if (winner) {
        if (winner.requestHash !== requestHash) {
          throw new AppError(
            422,
            "CONFLICT",
            "Idempotency-Key was already used with different order details.",
          );
        }
        const replayedOrder = await loadOrderWithItems(db, winner);
        return { order: replayedOrder, replayed: true };
      }
    }
    throw err;
  }
}

/** List orders owned by the signed-in user, newest first. */
export async function listUserOrders(
  db: Db,
  userId: string,
): Promise<OrderDto[]> {
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt));

  if (orderRows.length === 0) {
    return [];
  }

  const orderIds: string[] = [];
  for (const o of orderRows) {
    orderIds.push(o.id);
  }

  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));

  const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const item of allItems) {
    const list = itemsByOrder.get(item.orderId);
    if (list) {
      list.push(item);
    } else {
      itemsByOrder.set(item.orderId, [item]);
    }
  }

  const result: OrderDto[] = [];
  for (const o of orderRows) {
    result.push(serializeOrder(o, itemsByOrder.get(o.id) ?? []));
  }
  return result;
}

/** Fetch one order owned by the signed-in user; returns 404 if missing or owned by someone else. */
export async function getUserOrder(
  db: Db,
  userId: string,
  orderId: string,
): Promise<OrderDto> {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Order not found.");
  }

  return await loadOrderWithItems(db, row);
}

/** Release expired active stock holds and cancel any unpaid pending orders tied to them. */
export async function releaseExpiredReservations(
  db: Db,
  now: Date = new Date(),
): Promise<{ releasedCount: number; cancelledOrderIds: string[] }> {
  return await db.transaction(async (tx) => {
    const releasedRows = await tx
      .update(stockReservations)
      .set({ status: "released" })
      .where(
        and(
          eq(stockReservations.status, "active"),
          lte(stockReservations.expiresAt, now),
        ),
      )
      .returning({
        id: stockReservations.id,
        orderId: stockReservations.orderId,
      });

    if (releasedRows.length === 0) {
      return { releasedCount: 0, cancelledOrderIds: [] };
    }

    const orderIdSet = new Set<string>();
    for (const r of releasedRows) {
      orderIdSet.add(r.orderId);
    }
    const candidateOrderIds = [...orderIdSet];

    const unpaidOrderRows = await tx
      .select()
      .from(orders)
      .where(
        and(
          inArray(orders.id, candidateOrderIds),
          inArray(orders.paymentStatus, ["unpaid", "pending", "failed"]),
          eq(orders.fulfillmentStatus, "pending"),
        ),
      )
      .for("update");

    const cancelledOrderIds: string[] = [];
    for (const order of unpaidOrderRows) {
      const nextTimeline: OrderTimelineEntry[] = [
        ...order.timeline,
        { title: "Reservation expired", date: now.toISOString() },
      ];
      await tx
        .update(orders)
        .set({
          fulfillmentStatus: "cancelled",
          reservationExpiresAt: null,
          timeline: nextTimeline,
          updatedAt: now,
        })
        .where(eq(orders.id, order.id));
      cancelledOrderIds.push(order.id);
    }

    return {
      releasedCount: releasedRows.length,
      cancelledOrderIds,
    };
  });
}
