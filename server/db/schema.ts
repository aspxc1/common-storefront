import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  short: text("short").notNull(),
  sub: text("sub").notNull(),
  icon: text("icon").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    brand: text("brand").notNull(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    priceCents: integer("price_cents").notNull(),
    image: text("image").notNull(),
    alt: text("alt").notNull(),
    colors: jsonb("colors").$type<[string, string][]>().notNull(),
    sizes: jsonb("sizes").$type<string[] | null>(),
    badge: text("badge"),
    newRank: integer("new_rank").notNull().default(0),
    description: text("description").notNull(),
    details: text("details").notNull(),
    status: text("status").notNull().default("published"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("products_status_category_idx").on(t.status, t.categoryId),
    index("products_status_price_idx").on(t.status, t.priceCents),
    check("products_price_cents_positive", sql`${t.priceCents} > 0`),
    check(
      "products_status_valid",
      sql`${t.status} IN ('draft', 'published', 'archived')`,
    ),
  ],
);

export const variants = pgTable(
  "variants",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    color: text("color").notNull(),
    size: text("size").notNull(),
    onHand: integer("on_hand").notNull(),
    priceCents: integer("price_cents"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("variants_product_id_idx").on(t.productId),
    check("variants_on_hand_nonnegative", sql`${t.onHand} >= 0`),
    check(
      "variants_price_cents_positive",
      sql`${t.priceCents} IS NULL OR ${t.priceCents} > 0`,
    ),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("customer"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("users_username_lower_idx").on(sql`lower(${t.username})`),
    check("users_role_valid", sql`${t.role} IN ('customer', 'admin')`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    detail: text("detail").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_log_created_at_idx").on(t.createdAt)],
);

export interface OrderAddress {
  label: string;
  name: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface OrderTimelineEntry {
  title: string;
  date: string;
}

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    email: text("email").notNull(),
    address: jsonb("address").$type<OrderAddress>().notNull(),
    subtotalCents: integer("subtotal_cents").notNull(),
    shippingCents: integer("shipping_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    paymentStatus: text("payment_status").notNull().default("unpaid"),
    fulfillmentStatus: text("fulfillment_status").notNull().default("pending"),
    refundStatus: text("refund_status").notNull().default("none"),
    refundedCents: integer("refunded_cents").notNull().default(0),
    tracking: text("tracking").notNull().default(""),
    timeline: jsonb("timeline").$type<OrderTimelineEntry[]>().notNull(),
    reservationExpiresAt: timestamp("reservation_expires_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("orders_user_idempotency_idx").on(t.userId, t.idempotencyKey),
    index("orders_user_created_idx").on(t.userId, t.createdAt),
    check(
      "orders_totals_nonnegative",
      sql`${t.subtotalCents} >= 0 AND ${t.shippingCents} >= 0 AND ${t.discountCents} >= 0 AND ${t.totalCents} >= 0 AND ${t.refundedCents} >= 0`,
    ),
    check(
      "orders_payment_status_valid",
      sql`${t.paymentStatus} IN ('unpaid', 'pending', 'paid', 'failed', 'refunded')`,
    ),
    check(
      "orders_fulfillment_status_valid",
      sql`${t.fulfillmentStatus} IN ('pending', 'packing', 'shipped', 'delivered', 'cancelled')`,
    ),
    check(
      "orders_refund_status_valid",
      sql`${t.refundStatus} IN ('none', 'pending', 'failed', 'succeeded')`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    variantId: text("variant_id").notNull(),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    image: text("image").notNull(),
    variantLabel: text("variant_label").notNull(),
    qty: integer("qty").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    check("order_items_qty_valid", sql`${t.qty} > 0 AND ${t.qty} <= 9`),
    check("order_items_price_positive", sql`${t.unitPriceCents} > 0`),
  ],
);

export const stockReservations = pgTable(
  "stock_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: text("variant_id")
      .notNull()
      .references(() => variants.id),
    qty: integer("qty").notNull(),
    status: text("status").notNull().default("active"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("stock_reservations_variant_active_idx").on(
      t.variantId,
      t.status,
      t.expiresAt,
    ),
    index("stock_reservations_order_id_idx").on(t.orderId),
    check("stock_reservations_qty_positive", sql`${t.qty} > 0`),
    check(
      "stock_reservations_status_valid",
      sql`${t.status} IN ('active', 'consumed', 'released')`,
    ),
  ],
);

export const paymentSessions = pgTable(
  "payment_sessions",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerSessionId: text("provider_session_id").notNull().unique(),
    status: text("status").notNull().default("open"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    checkoutUrl: text("checkout_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("payment_sessions_order_status_idx").on(t.orderId, t.status),
    check("payment_sessions_amount_nonnegative", sql`${t.amountCents} >= 0`),
    check(
      "payment_sessions_status_valid",
      sql`${t.status} IN ('open', 'completed', 'failed', 'cancelled')`,
    ),
  ],
);

export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: text("event_id").notNull(),
    provider: text("provider").notNull(),
    eventType: text("event_type").notNull(),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("payment_events_event_id_idx").on(t.eventId),
    index("payment_events_order_id_idx").on(t.orderId),
  ],
);
