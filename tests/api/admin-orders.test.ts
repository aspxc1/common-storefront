import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Express } from "express";
import path from "node:path";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import {
  categories,
  products,
  users,
  variants,
} from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";
import { releaseExpiredReservations } from "../../server/modules/orders/orders.service.ts";
import { FakeProvider } from "../../server/modules/payments/provider.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;
const TEST_WEBHOOK_SECRET = "test_admin_orders_webhook_secret";

const sampleAddress = {
  label: "Home",
  name: "Alice Doe",
  line1: "42 Market St",
  city: "Austin",
  postalCode: "78701",
  country: "United States",
};

describe.skipIf(!testDbUrl)("admin orders, fulfillment, and refunds API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;
  let provider: FakeProvider;
  let adminAgent: ReturnType<typeof request.agent>;
  let aliceAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    const conn = createDb(testDbUrl!);
    pool = conn.pool;
    db = conn.db;

    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });

    provider = new FakeProvider({ webhookSecret: TEST_WEBHOOK_SECRET });
    app = createApp(db, {
      appUrl: "http://127.0.0.1:4173",
      provider,
    });
  });

  beforeEach(async () => {
    provider.failNextRefund = false;
    provider.cancelledSessionIds.clear();

    await db.execute(
      sql`TRUNCATE TABLE payment_events, payment_sessions, stock_reservations, order_items, orders, audit_log, variants, products, categories, sessions, users CASCADE`,
    );

    await db.insert(categories).values({
      id: "Home",
      label: "Home",
      short: "Home",
      sub: "Lighting and living",
      icon: "lamp",
    });

    await db.insert(products).values({
      id: "ceramic-mug",
      name: "Ceramic Mug",
      brand: "Common Studio",
      categoryId: "Home",
      priceCents: 4000,
      image: "mug",
      alt: "Ceramic Mug",
      colors: [["Oat", "#d8d1c5"]],
      sizes: ["One Size"],
      newRank: 1,
      description: "Wheel-thrown stoneware mug.",
      details: "Stoneware clay.",
      status: "published",
    });

    await db.insert(variants).values({
      id: "v-mug-oat",
      productId: "ceramic-mug",
      sku: "CM-MUG-OAT",
      color: "Oat",
      size: "One Size",
      onHand: 3,
      priceCents: null,
    });

    const adminHash = await hashPassword("admin-secret-123");
    const aliceHash = await hashPassword("alice-secret-123");

    await db.insert(users).values([
      {
        name: "Store Admin",
        email: "admin@example.test",
        passwordHash: adminHash,
        role: "admin",
      },
      {
        name: "Alice Doe",
        email: "alice@example.test",
        passwordHash: aliceHash,
        role: "customer",
      },
    ]);

    adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post("/api/auth/login").send({
      email: "admin@example.test",
      password: "admin-secret-123",
    });
    expect(adminLogin.status).toBe(200);

    aliceAgent = request.agent(app);
    const aliceLogin = await aliceAgent.post("/api/auth/login").send({
      email: "alice@example.test",
      password: "alice-secret-123",
    });
    expect(aliceLogin.status).toBe(200);
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  async function createUnpaidOrder(key: string, qty = 1) {
    const subtotal = qty * 4000;
    const expectedTotal = subtotal >= 10000 ? subtotal : subtotal + 500;
    const orderRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", key)
      .send({
        items: [{ variantId: "v-mug-oat", qty }],
        address: sampleAddress,
        expectedTotal,
      });
    expect(orderRes.status).toBe(201);
    return orderRes.body.order as { id: string; total: number };
  }

  async function createPaidOrder(qty = 1, key = "paid-order-1") {
    const order = await createUnpaidOrder(key, qty);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(sessionRes.status).toBe(200);
    const providerSessionId = sessionRes.body.session.providerSessionId as string;

    const rawBody = JSON.stringify({
      eventId: `evt_${key}`,
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: providerSessionId,
      amountCents: order.total,
      currency: "USD",
    });
    const sig = provider.signWebhook(rawBody);
    const webhookRes = await request(app)
      .post("/api/webhooks/payment")
      .set("Content-Type", "application/json")
      .set("X-Payment-Signature", sig)
      .send(rawBody);
    expect(webhookRes.status).toBe(200);
    return { order, providerSessionId };
  }

  test("admin order routes deny anonymous (401) and customer (403) while allowing admin list and detail", async () => {
    const { order } = await createPaidOrder(1, "admin-auth-1");

    const anonList = await request(app).get("/api/admin/orders");
    expect(anonList.status).toBe(401);
    expect(anonList.body.error.code).toBe("UNAUTHENTICATED");

    const customerList = await aliceAgent.get("/api/admin/orders");
    expect(customerList.status).toBe(403);
    expect(customerList.body.error.code).toBe("FORBIDDEN");

    const customerPack = await aliceAgent.post(`/api/admin/orders/${order.id}/pack`);
    expect(customerPack.status).toBe(403);

    const adminList = await adminAgent.get("/api/admin/orders");
    expect(adminList.status).toBe(200);
    expect(adminList.body.items).toHaveLength(1);
    expect(adminList.body.items[0].id).toBe(order.id);

    const adminDetail = await adminAgent.get(`/api/admin/orders/${order.id}`);
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.order.id).toBe(order.id);
  });

  test("fulfillment happy path: paid -> pack -> ship -> deliver writes timeline and audit log", async () => {
    const { order } = await createPaidOrder(1, "fulfill-happy-1");

    const packRes = await adminAgent.post(`/api/admin/orders/${order.id}/pack`);
    expect(packRes.status).toBe(200);
    expect(packRes.body.order.status).toBe("packing");

    const shipRes = await adminAgent
      .post(`/api/admin/orders/${order.id}/ship`)
      .send({ tracking: "TRK-998877" });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.order.status).toBe("shipped");
    expect(shipRes.body.order.tracking).toBe("TRK-998877");

    const deliverRes = await adminAgent.post(
      `/api/admin/orders/${order.id}/deliver`,
    );
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.order.status).toBe("delivered");

    const titles = deliverRes.body.order.timeline.map(
      (e: { title: string }) => e.title,
    );
    expect(titles).toContain("Packing order");
    expect(titles).toContain("Shipped (TRK-998877)");
    expect(titles).toContain("Delivered");

    const auditRes = await adminAgent.get("/api/admin/audit");
    expect(auditRes.status).toBe(200);
    const actions = auditRes.body.items.map((a: { action: string }) => a.action);
    expect(actions).toContain("order.pack");
    expect(actions).toContain("order.ship");
    expect(actions).toContain("order.deliver");
  });

  test("rejects invalid fulfillment transitions and bad tracking input", async () => {
    const unpaid = await createUnpaidOrder("invalid-unpaid-1");
    const packUnpaid = await adminAgent.post(
      `/api/admin/orders/${unpaid.id}/pack`,
    );
    expect(packUnpaid.status).toBe(409);
    expect(packUnpaid.body.error.code).toBe("CONFLICT");

    const { order: paid } = await createPaidOrder(1, "invalid-paid-1");
    const skipToDeliver = await adminAgent.post(
      `/api/admin/orders/${paid.id}/deliver`,
    );
    expect(skipToDeliver.status).toBe(409);
    expect(skipToDeliver.body.error.code).toBe("CONFLICT");

    const badTracking = await adminAgent
      .post(`/api/admin/orders/${paid.id}/ship`)
      .send({ tracking: "x" });
    expect(badTracking.status).toBe(400);
    expect(badTracking.body.error.code).toBe("VALIDATION");

    const cancelled = await createUnpaidOrder("invalid-cancel-1");
    await aliceAgent.post(`/api/orders/${cancelled.id}/cancel`);
    const shipCancelled = await adminAgent
      .post(`/api/admin/orders/${cancelled.id}/ship`)
      .send({ tracking: "TRK-111222" });
    expect(shipCancelled.status).toBe(409);
    expect(shipCancelled.body.error.code).toBe("CONFLICT");
  });

  test("unshipped full refund restores stock once, blocks shipping, and prevents repeat refunds", async () => {
    const { order } = await createPaidOrder(2, "refund-ok-1");

    const [beforeVariant] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(beforeVariant.onHand).toBe(1);

    const refundRes = await adminAgent.post(
      `/api/admin/orders/${order.id}/refund`,
    );
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.order.status).toBe("refunded");
    expect(refundRes.body.order.refundStatus).toBe("succeeded");
    expect(refundRes.body.order.refunded).toBe(order.total);

    const [afterVariant] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(afterVariant.onHand).toBe(3);

    const packAfterRefund = await adminAgent.post(
      `/api/admin/orders/${order.id}/pack`,
    );
    expect(packAfterRefund.status).toBe(409);

    const shipAfterRefund = await adminAgent
      .post(`/api/admin/orders/${order.id}/ship`)
      .send({ tracking: "TRK-REFUNDED" });
    expect(shipAfterRefund.status).toBe(409);

    const secondRefund = await adminAgent.post(
      `/api/admin/orders/${order.id}/refund`,
    );
    expect(secondRefund.status).toBe(409);

    const [stillThree] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(stillThree.onHand).toBe(3);

    const auditRes = await adminAgent.get("/api/admin/audit");
    const actions = auditRes.body.items.map((a: { action: string }) => a.action);
    expect(actions).toContain("order.refund");
  });

  test("refund blocks already-shipped orders and recovers safely when provider refund fails", async () => {
    const { order: shipped } = await createPaidOrder(1, "refund-shipped-1");
    await adminAgent
      .post(`/api/admin/orders/${shipped.id}/ship`)
      .send({ tracking: "TRK-555" });

    const refundShipped = await adminAgent.post(
      `/api/admin/orders/${shipped.id}/refund`,
    );
    expect(refundShipped.status).toBe(409);

    const { order: retryable } = await createPaidOrder(1, "refund-retry-1");
    const [variantBefore] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantBefore.onHand).toBe(1);

    provider.failNextRefund = true;
    const failedRefund = await adminAgent.post(
      `/api/admin/orders/${retryable.id}/refund`,
    );
    expect(failedRefund.status).toBe(200);
    expect(failedRefund.body.order.refundStatus).toBe("failed");
    expect(failedRefund.body.order.status).not.toBe("refunded");

    const [variantStillOne] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantStillOne.onHand).toBe(1);

    const retryRes = await adminAgent.post(
      `/api/admin/orders/${retryable.id}/refund`,
    );
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.order.refundStatus).toBe("succeeded");
    expect(retryRes.body.order.status).toBe("refunded");

    const [variantRestored] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantRestored.onHand).toBe(2);
  });

  test("reconcile retries failed late-capture refund without phantom restocking", async () => {
    const order = await createUnpaidOrder("late-reconcile-1", 1);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    const sessionId = sessionRes.body.session.providerSessionId as string;

    await releaseExpiredReservations(db, new Date(Date.now() + 31 * 60 * 1000));
    provider.failNextRefund = true;

    const rawBody = JSON.stringify({
      eventId: "evt_late_reconcile_1",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId,
      amountCents: order.total,
      currency: "USD",
    });
    const webhookRes = await request(app)
      .post("/api/webhooks/payment")
      .set("Content-Type", "application/json")
      .set("X-Payment-Signature", provider.signWebhook(rawBody))
      .send(rawBody);
    expect(webhookRes.status).toBe(200);

    const beforeReconcile = await adminAgent.get(`/api/admin/orders/${order.id}`);
    expect(beforeReconcile.body.order.refundStatus).toBe("failed");

    const reconcileRes = await adminAgent.post(
      `/api/admin/orders/${order.id}/reconcile`,
    );
    expect(reconcileRes.status).toBe(200);
    expect(reconcileRes.body.order.refundStatus).toBe("succeeded");
    expect(reconcileRes.body.order.refunded).toBe(order.total);

    const [variantRow] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantRow.onHand).toBe(3);
  });

  test("concurrent ship and refund on the same paid order allow only one to succeed", async () => {
    const { order } = await createPaidOrder(1, "race-ship-refund-1");

    const [shipRes, refundRes] = await Promise.all([
      adminAgent
        .post(`/api/admin/orders/${order.id}/ship`)
        .send({ tracking: "TRK-RACE-1" }),
      adminAgent.post(`/api/admin/orders/${order.id}/refund`),
    ]);

    const sortedStatuses = [shipRes.status, refundRes.status].sort(
      (a, b) => a - b,
    );
    expect(sortedStatuses).toEqual([200, 409]);
  });
});
