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
  stockReservations,
  users,
  variants,
} from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";
import { releaseExpiredReservations } from "../../server/modules/orders/orders.service.ts";
import {
  FakeProvider,
  type PaymentWebhookEvent,
} from "../../server/modules/payments/provider.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;
const TEST_WEBHOOK_SECRET = "test_webhook_secret_12345";

const sampleAddress = {
  label: "Home",
  name: "Alice Doe",
  line1: "42 Market St",
  city: "Austin",
  postalCode: "78701",
  country: "United States",
};

describe.skipIf(!testDbUrl)("payments and webhooks API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;
  let provider: FakeProvider;
  let aliceAgent: ReturnType<typeof request.agent>;
  let bobAgent: ReturnType<typeof request.agent>;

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

    const aliceHash = await hashPassword("alice-secret-123");
    const bobHash = await hashPassword("bob-secret-123");

    await db.insert(users).values([
      {
        name: "Alice Doe",
        email: "alice@example.test",
        passwordHash: aliceHash,
        role: "customer",
      },
      {
        name: "Bob Smith",
        email: "bob@example.test",
        passwordHash: bobHash,
        role: "customer",
      },
    ]);

    aliceAgent = request.agent(app);
    const aliceLogin = await aliceAgent.post("/api/auth/login").send({
      email: "alice@example.test",
      password: "alice-secret-123",
    });
    expect(aliceLogin.status).toBe(200);

    bobAgent = request.agent(app);
    const bobLogin = await bobAgent.post("/api/auth/login").send({
      email: "bob@example.test",
      password: "bob-secret-123",
    });
    expect(bobLogin.status).toBe(200);
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  async function placeAliceOrder(idempotencyKey = "pay-order-1", qty = 2) {
    const subtotal = qty * 4000;
    const expectedTotal = subtotal >= 10000 ? subtotal : subtotal + 500;
    const res = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", idempotencyKey)
      .send({
        items: [{ variantId: "v-mug-oat", qty }],
        address: sampleAddress,
        expectedTotal,
      });
    expect(res.status).toBe(201);
    return res.body.order as { id: string; total: number };
  }

  function postSignedWebhook(
    event: PaymentWebhookEvent,
    options?: { signature?: string; timestampSeconds?: number; rawBody?: string },
  ) {
    const rawBody = options?.rawBody ?? JSON.stringify(event);
    const signature =
      options?.signature ??
      provider.signWebhook(rawBody, options?.timestampSeconds);

    const req = request(app)
      .post("/api/webhooks/payment")
      .set("Content-Type", "application/json");
    if (signature !== "") {
      req.set("X-Payment-Signature", signature);
    }
    return req.send(rawBody);
  }

  test("payment session and cancel routes enforce auth (401) and owner isolation (404)", async () => {
    const order = await placeAliceOrder("auth-gate-1");

    const anonSession = await request(app).post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(anonSession.status).toBe(401);
    expect(anonSession.body.error.code).toBe("UNAUTHENTICATED");

    const anonCancel = await request(app).post(`/api/orders/${order.id}/cancel`);
    expect(anonCancel.status).toBe(401);
    expect(anonCancel.body.error.code).toBe("UNAUTHENTICATED");

    const bobSession = await bobAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(bobSession.status).toBe(404);
    expect(bobSession.body.error.code).toBe("NOT_FOUND");

    const bobCancel = await bobAgent.post(`/api/orders/${order.id}/cancel`);
    expect(bobCancel.status).toBe(404);
    expect(bobCancel.body.error.code).toBe("NOT_FOUND");
  });

  test("POST /api/orders/:id/payment-session creates session, reuses open session, and rejects expired hold", async () => {
    const order = await placeAliceOrder("session-reuse-1");

    const firstRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.session).toMatchObject({
      orderId: order.id,
      provider: "fake",
      status: "open",
      amountCents: order.total,
      currency: "USD",
    });
    expect(firstRes.body.session.checkoutUrl).toMatch(/^\/fake-pay\/fps_/);

    const orderWhilePending = await aliceAgent.get(`/api/orders/${order.id}`);
    expect(orderWhilePending.status).toBe(200);
    expect(orderWhilePending.body.order.payment).toBe("pending");
    expect(orderWhilePending.body.order.status).toBe("processing");

    const secondRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.session.providerSessionId).toBe(
      firstRes.body.session.providerSessionId,
    );

    const expiredOrder = await placeAliceOrder("session-expired-1", 1);
    await releaseExpiredReservations(db, new Date(Date.now() + 31 * 60 * 1000));

    const expiredRes = await aliceAgent.post(
      `/api/orders/${expiredOrder.id}/payment-session`,
    );
    expect(expiredRes.status).toBe(409);
    expect(expiredRes.body.error.code).toBe("CONFLICT");
  });

  test("POST /api/webhooks/payment rejects missing, tampered, wrong-secret, and stale signatures with 400", async () => {
    const order = await placeAliceOrder("sig-check-1", 1);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(sessionRes.status).toBe(200);

    const event: PaymentWebhookEvent = {
      eventId: "evt_sig_1",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: sessionRes.body.session.providerSessionId,
      amountCents: order.total,
      currency: "USD",
    };

    const missingSig = await postSignedWebhook(event, { signature: "" });
    expect(missingSig.status).toBe(400);
    expect(missingSig.body.error.code).toBe("VALIDATION");

    const validSig = provider.signWebhook(JSON.stringify(event));
    const tampered = await postSignedWebhook(event, {
      signature: validSig,
      rawBody: JSON.stringify({ ...event, amountCents: 100 }),
    });
    expect(tampered.status).toBe(400);
    expect(tampered.body.error.code).toBe("VALIDATION");

    const otherProvider = new FakeProvider({
      webhookSecret: "completely_different_secret",
    });
    const wrongSecret = await postSignedWebhook(event, {
      signature: otherProvider.signWebhook(JSON.stringify(event)),
    });
    expect(wrongSecret.status).toBe(400);
    expect(wrongSecret.body.error.code).toBe("VALIDATION");

    const staleTimestamp = Math.floor(Date.now() / 1000) - 600;
    const stale = await postSignedWebhook(event, {
      timestampSeconds: staleTimestamp,
    });
    expect(stale.status).toBe(400);
    expect(stale.body.error.code).toBe("VALIDATION");
  });

  test("payment_succeeded webhook consumes holds, decrements on_hand, marks order paid, and deduplicates repeat event_id", async () => {
    const order = await placeAliceOrder("paid-ok-1", 2);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(sessionRes.status).toBe(200);

    const event: PaymentWebhookEvent = {
      eventId: "evt_paid_1",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: sessionRes.body.session.providerSessionId,
      amountCents: order.total,
      currency: "USD",
    };

    const firstWebhook = await postSignedWebhook(event);
    expect(firstWebhook.status).toBe(200);
    expect(firstWebhook.body).toEqual({ ok: true, deduplicated: false });

    const duplicateWebhook = await postSignedWebhook(event);
    expect(duplicateWebhook.status).toBe(200);
    expect(duplicateWebhook.body).toEqual({ ok: true, deduplicated: true });

    const orderRes = await aliceAgent.get(`/api/orders/${order.id}`);
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.order.payment).toBe("paid");
    expect(orderRes.body.order.status).toBe("paid");
    expect(orderRes.body.order.reservationEnds).toBeUndefined();
    expect(
      orderRes.body.order.timeline.some(
        (e: { title: string }) => e.title === "Payment received",
      ),
    ).toBe(true);

    const [variantRow] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantRow.onHand).toBe(1);

    const holdRows = await db
      .select()
      .from(stockReservations)
      .where(eq(stockReservations.orderId, order.id));
    expect(holdRows).toHaveLength(1);
    expect(holdRows[0].status).toBe("consumed");
  });

  test("payment_failed marks order failed while keeping hold alive for retry, and ignores out-of-order failure after paid", async () => {
    const order = await placeAliceOrder("retry-flow-1", 1);
    const firstSession = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(firstSession.status).toBe(200);

    const failWebhook = await postSignedWebhook({
      eventId: "evt_fail_1",
      type: "payment_failed",
      orderId: order.id,
      sessionId: firstSession.body.session.providerSessionId,
      amountCents: order.total,
      currency: "USD",
    });
    expect(failWebhook.status).toBe(200);

    const afterFail = await aliceAgent.get(`/api/orders/${order.id}`);
    expect(afterFail.body.order.payment).toBe("failed");

    const mugPublic = await request(app).get("/api/products/ceramic-mug");
    expect(mugPublic.body.product.variants[0].stock).toBe(2);

    const retrySession = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(retrySession.status).toBe(200);
    expect(retrySession.body.session.providerSessionId).not.toBe(
      firstSession.body.session.providerSessionId,
    );

    const succeedWebhook = await postSignedWebhook({
      eventId: "evt_retry_paid_1",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: retrySession.body.session.providerSessionId,
      amountCents: order.total,
      currency: "USD",
    });
    expect(succeedWebhook.status).toBe(200);

    const lateOutOfOrderFail = await postSignedWebhook({
      eventId: "evt_late_fail_2",
      type: "payment_failed",
      orderId: order.id,
      sessionId: firstSession.body.session.providerSessionId,
      amountCents: order.total,
      currency: "USD",
    });
    expect(lateOutOfOrderFail.status).toBe(200);

    const finalOrder = await aliceAgent.get(`/api/orders/${order.id}`);
    expect(finalOrder.body.order.payment).toBe("paid");
    expect(finalOrder.body.order.status).toBe("paid");
  });

  test("webhook rejects amount or currency mismatch with 400 VALIDATION", async () => {
    const order = await placeAliceOrder("mismatch-1", 1);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(sessionRes.status).toBe(200);

    const wrongAmount = await postSignedWebhook({
      eventId: "evt_bad_amount",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: sessionRes.body.session.providerSessionId,
      amountCents: order.total - 100,
      currency: "USD",
    });
    expect(wrongAmount.status).toBe(400);
    expect(wrongAmount.body.error.code).toBe("VALIDATION");

    const wrongCurrency = await postSignedWebhook({
      eventId: "evt_bad_currency",
      type: "payment_succeeded",
      orderId: order.id,
      sessionId: sessionRes.body.session.providerSessionId,
      amountCents: order.total,
      currency: "EUR",
    });
    expect(wrongCurrency.status).toBe(400);
    expect(wrongCurrency.body.error.code).toBe("VALIDATION");
  });

  test("late capture after hold expiry triggers provider refund instead of confirming order, and marks failed refund recoverable", async () => {
    const order1 = await placeAliceOrder("late-cap-1", 1);
    const session1 = await aliceAgent.post(
      `/api/orders/${order1.id}/payment-session`,
    );
    expect(session1.status).toBe(200);

    await releaseExpiredReservations(db, new Date(Date.now() + 31 * 60 * 1000));

    const lateRes1 = await postSignedWebhook({
      eventId: "evt_late_cap_1",
      type: "payment_succeeded",
      orderId: order1.id,
      sessionId: session1.body.session.providerSessionId,
      amountCents: order1.total,
      currency: "USD",
    });
    expect(lateRes1.status).toBe(200);

    const afterLate1 = await aliceAgent.get(`/api/orders/${order1.id}`);
    expect(afterLate1.body.order.payment).not.toBe("paid");
    expect(afterLate1.body.order.refundStatus).toBe("succeeded");
    expect(afterLate1.body.order.refunded).toBe(order1.total);

    const [variantRow] = await db
      .select()
      .from(variants)
      .where(eq(variants.id, "v-mug-oat"));
    expect(variantRow.onHand).toBe(3);

    const order2 = await placeAliceOrder("late-cap-fail-2", 1);
    const session2 = await aliceAgent.post(
      `/api/orders/${order2.id}/payment-session`,
    );
    expect(session2.status).toBe(200);

    await releaseExpiredReservations(db, new Date(Date.now() + 31 * 60 * 1000));
    provider.failNextRefund = true;

    const lateRes2 = await postSignedWebhook({
      eventId: "evt_late_cap_2",
      type: "payment_succeeded",
      orderId: order2.id,
      sessionId: session2.body.session.providerSessionId,
      amountCents: order2.total,
      currency: "USD",
    });
    expect(lateRes2.status).toBe(200);

    const afterLate2 = await aliceAgent.get(`/api/orders/${order2.id}`);
    expect(afterLate2.body.order.payment).not.toBe("paid");
    expect(afterLate2.body.order.refundStatus).toBe("failed");
  });

  test("POST /api/orders/:id/cancel releases holds, cancels open session, and rejects already-paid orders", async () => {
    const order = await placeAliceOrder("cancel-ok-1", 2);
    const sessionRes = await aliceAgent.post(
      `/api/orders/${order.id}/payment-session`,
    );
    expect(sessionRes.status).toBe(200);

    const cancelRes = await aliceAgent.post(`/api/orders/${order.id}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe("cancelled");
    expect(cancelRes.body.order.reservationEnds).toBeUndefined();
    expect(
      provider.cancelledSessionIds.has(
        sessionRes.body.session.providerSessionId,
      ),
    ).toBe(true);

    const mugPublic = await request(app).get("/api/products/ceramic-mug");
    expect(mugPublic.body.product.variants[0].stock).toBe(3);

    const paidOrder = await placeAliceOrder("cancel-paid-1", 1);
    const paidSession = await aliceAgent.post(
      `/api/orders/${paidOrder.id}/payment-session`,
    );
    await postSignedWebhook({
      eventId: "evt_paid_for_cancel",
      type: "payment_succeeded",
      orderId: paidOrder.id,
      sessionId: paidSession.body.session.providerSessionId,
      amountCents: paidOrder.total,
      currency: "USD",
    });

    const cancelPaidRes = await aliceAgent.post(
      `/api/orders/${paidOrder.id}/cancel`,
    );
    expect(cancelPaidRes.status).toBe(409);
    expect(cancelPaidRes.body.error.code).toBe("CONFLICT");
  });
});
