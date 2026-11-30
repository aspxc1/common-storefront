import "dotenv/config";
import { and, eq, sql } from "drizzle-orm";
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

const testDbUrl = process.env.TEST_DATABASE_URL;

const sampleAddress = {
  label: "Home",
  name: "Alice Doe",
  line1: "42 Market St",
  city: "Austin",
  postalCode: "78701",
  country: "United States",
};

describe.skipIf(!testDbUrl)("checkout, atomic holds, and orders API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;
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
    app = createApp(db, { appUrl: "http://127.0.0.1:4173" });
  });

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE TABLE stock_reservations, order_items, orders, audit_log, variants, products, categories, sessions, users CASCADE`,
    );

    await db.insert(categories).values({
      id: "Home",
      label: "Home",
      short: "Home",
      sub: "Lighting and living",
      icon: "lamp",
    });

    await db.insert(products).values([
      {
        id: "ceramic-mug",
        name: "Ceramic Mug",
        brand: "Common Studio",
        categoryId: "Home",
        priceCents: 4000,
        image: "mug",
        alt: "Ceramic Mug",
        colors: [
          ["Oat", "#d8d1c5"],
          ["Clay", "#9b6b57"],
        ],
        sizes: ["One Size"],
        newRank: 1,
        description: "Wheel-thrown stoneware mug.",
        details: "Stoneware clay.",
        status: "published",
      },
      {
        id: "linen-throw",
        name: "Linen Throw",
        brand: "Common Studio",
        categoryId: "Home",
        priceCents: 11000,
        image: "throw",
        alt: "Linen Throw",
        colors: [["Sand", "#d2c5b4"]],
        sizes: ["One Size"],
        newRank: 2,
        description: "Washed European flax linen throw.",
        details: "100% linen.",
        status: "published",
      },
    ]);

    await db.insert(variants).values([
      {
        id: "v-mug-oat",
        productId: "ceramic-mug",
        sku: "CM-MUG-OAT",
        color: "Oat",
        size: "One Size",
        onHand: 3,
        priceCents: null,
      },
      {
        id: "v-mug-limited",
        productId: "ceramic-mug",
        sku: "CM-MUG-LTD",
        color: "Clay",
        size: "One Size",
        onHand: 1,
        priceCents: 6500,
      },
      {
        id: "v-throw-sand",
        productId: "linen-throw",
        sku: "CM-THR-SND",
        color: "Sand",
        size: "One Size",
        onHand: 2,
        priceCents: null,
      },
    ]);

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

  test("order and checkout routes require authentication (401 UNAUTHENTICATED)", async () => {
    const quoteRes = await request(app)
      .post("/api/checkout/quote")
      .send({ items: [{ variantId: "v-mug-oat", qty: 1 }] });
    expect(quoteRes.status).toBe(401);
    expect(quoteRes.body.error.code).toBe("UNAUTHENTICATED");

    const createRes = await request(app)
      .post("/api/orders")
      .set("Idempotency-Key", "anon-key-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 4500,
      });
    expect(createRes.status).toBe(401);
    expect(createRes.body.error.code).toBe("UNAUTHENTICATED");

    const listRes = await request(app).get("/api/orders");
    expect(listRes.status).toBe(401);
    expect(listRes.body.error.code).toBe("UNAUTHENTICATED");

    const getRes = await request(app).get("/api/orders/CM-MISSING");
    expect(getRes.status).toBe(401);
    expect(getRes.body.error.code).toBe("UNAUTHENTICATED");
  });

  test("quote calculates server prices, shipping threshold, and rejects duplicate variants", async () => {
    const mugQuote = await aliceAgent
      .post("/api/checkout/quote")
      .send({ items: [{ variantId: "v-mug-oat", qty: 1 }] });
    expect(mugQuote.status).toBe(200);
    expect(mugQuote.body.quote).toMatchObject({
      subtotal: 4000,
      discount: 0,
      shipping: 500,
      total: 4500,
    });
    expect(mugQuote.body.quote.items[0]).toMatchObject({
      variantId: "v-mug-oat",
      unitPrice: 4000,
      lineTotal: 4000,
      available: 3,
    });

    const limitedQuote = await aliceAgent
      .post("/api/checkout/quote")
      .send({ items: [{ variantId: "v-mug-limited", qty: 1 }] });
    expect(limitedQuote.status).toBe(200);
    expect(limitedQuote.body.quote).toMatchObject({
      subtotal: 6500,
      shipping: 500,
      total: 7000,
    });
    expect(limitedQuote.body.quote.items[0].unitPrice).toBe(6500);

    const throwQuote = await aliceAgent
      .post("/api/checkout/quote")
      .send({ items: [{ variantId: "v-throw-sand", qty: 1 }] });
    expect(throwQuote.status).toBe(200);
    expect(throwQuote.body.quote).toMatchObject({
      subtotal: 11000,
      shipping: 0,
      total: 11000,
    });

    const duplicateRes = await aliceAgent.post("/api/checkout/quote").send({
      items: [
        { variantId: "v-mug-oat", qty: 1 },
        { variantId: "v-mug-oat", qty: 1 },
      ],
    });
    expect(duplicateRes.status).toBe(400);
    expect(duplicateRes.body.error.code).toBe("VALIDATION");
  });

  test("creating orders places 30-min holds and reduces live public stock", async () => {
    const createMugRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "order-mug-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 2 }],
        address: sampleAddress,
        expectedTotal: 8500,
      });

    expect(createMugRes.status).toBe(201);
    expect(createMugRes.body.order).toMatchObject({
      status: "pending",
      payment: "unpaid",
      email: "alice@example.test",
      subtotal: 8000,
      shipping: 500,
      total: 8500,
    });
    expect(createMugRes.body.order.reservationEnds).toBeGreaterThan(Date.now());

    const mugPublicRes = await request(app).get("/api/products/ceramic-mug");
    expect(mugPublicRes.status).toBe(200);
    const oatVariant = mugPublicRes.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-oat",
    );
    expect(oatVariant.stock).toBe(1);

    const createThrowRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "order-throw-1")
      .send({
        items: [{ variantId: "v-throw-sand", qty: 2 }],
        address: sampleAddress,
        expectedTotal: 22000,
      });
    expect(createThrowRes.status).toBe(201);

    const availableProductsRes = await request(app).get(
      "/api/products?stock=available",
    );
    expect(availableProductsRes.status).toBe(200);
    const availableIds = availableProductsRes.body.items.map(
      (p: { id: string }) => p.id,
    );
    expect(availableIds).toContain("ceramic-mug");
    expect(availableIds).not.toContain("linen-throw");
  });

  test("idempotency replays 200 for identical retry and rejects 422 on payload mismatch", async () => {
    const firstRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "idem-key-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 4500,
      });
    expect(firstRes.status).toBe(201);

    const replayRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "idem-key-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 4500,
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.order.id).toBe(firstRes.body.order.id);

    const mugPublicRes = await request(app).get("/api/products/ceramic-mug");
    const oatVariant = mugPublicRes.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-oat",
    );
    expect(oatVariant.stock).toBe(2);

    const mismatchRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "idem-key-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 2 }],
        address: sampleAddress,
        expectedTotal: 8500,
      });
    expect(mismatchRes.status).toBe(422);
    expect(mismatchRes.body.error.code).toBe("CONFLICT");
  });

  test("stale expectedTotal rejects with 409 PRICE_CHANGED without reserving stock", async () => {
    await db
      .update(products)
      .set({ priceCents: 5000 })
      .where(eq(products.id, "ceramic-mug"));

    const res = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "price-change-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 4500,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("PRICE_CHANGED");

    const ordersRes = await aliceAgent.get("/api/orders");
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.items).toHaveLength(0);

    const mugPublicRes = await request(app).get("/api/products/ceramic-mug");
    const oatVariant = mugPublicRes.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-oat",
    );
    expect(oatVariant.stock).toBe(3);
  });

  test("multi-line order rolls back all holds when one line is out of stock", async () => {
    const res = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "atomic-rollback-1")
      .send({
        items: [
          { variantId: "v-mug-oat", qty: 2 },
          { variantId: "v-mug-limited", qty: 2 },
        ],
        address: sampleAddress,
        expectedTotal: 21000,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("OUT_OF_STOCK");

    const mugPublicRes = await request(app).get("/api/products/ceramic-mug");
    const oatVariant = mugPublicRes.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-oat",
    );
    expect(oatVariant.stock).toBe(3);

    const ordersRes = await aliceAgent.get("/api/orders");
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.items).toHaveLength(0);
  });

  test("concurrent buyers racing for last unit allow only one 201 and reject loser with 409", async () => {
    const [aliceRes, bobRes] = await Promise.all([
      aliceAgent
        .post("/api/orders")
        .set("Idempotency-Key", "race-alice-1")
        .send({
          items: [{ variantId: "v-mug-limited", qty: 1 }],
          address: sampleAddress,
          expectedTotal: 7000,
        }),
      bobAgent
        .post("/api/orders")
        .set("Idempotency-Key", "race-bob-1")
        .send({
          items: [{ variantId: "v-mug-limited", qty: 1 }],
          address: { ...sampleAddress, name: "Bob Smith" },
          expectedTotal: 7000,
        }),
    ]);

    const sortedStatuses = [aliceRes.status, bobRes.status].sort((a, b) => a - b);
    expect(sortedStatuses).toEqual([201, 409]);

    const loserRes = aliceRes.status === 409 ? aliceRes : bobRes;
    expect(loserRes.body.error.code).toBe("OUT_OF_STOCK");

    const mugPublicRes = await request(app).get("/api/products/ceramic-mug");
    const limitedVariant = mugPublicRes.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-limited",
    );
    expect(limitedVariant.stock).toBe(0);

    const activeRows = await db
      .select()
      .from(stockReservations)
      .where(
        and(
          eq(stockReservations.variantId, "v-mug-limited"),
          eq(stockReservations.status, "active"),
        ),
      );
    expect(activeRows).toHaveLength(1);
  });

  test("enforces owner isolation and preserves immutable order item snapshots", async () => {
    const createRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "snapshot-key-1")
      .send({
        items: [{ variantId: "v-mug-oat", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 4500,
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id as string;

    const bobListRes = await bobAgent.get("/api/orders");
    expect(bobListRes.status).toBe(200);
    expect(bobListRes.body.items).toEqual([]);

    const bobGetRes = await bobAgent.get(`/api/orders/${orderId}`);
    expect(bobGetRes.status).toBe(404);
    expect(bobGetRes.body.error.code).toBe("NOT_FOUND");

    await db
      .update(products)
      .set({ name: "Renamed Mug", priceCents: 6500 })
      .where(eq(products.id, "ceramic-mug"));

    const aliceGetRes = await aliceAgent.get(`/api/orders/${orderId}`);
    expect(aliceGetRes.status).toBe(200);
    expect(aliceGetRes.body.order.items[0]).toMatchObject({
      name: "Ceramic Mug",
      price: 4000,
    });
    expect(aliceGetRes.body.order.total).toBe(4500);
  });

  test("releaseExpiredReservations frees expired holds and cancels unpaid orders once", async () => {
    const aliceOrderRes = await aliceAgent
      .post("/api/orders")
      .set("Idempotency-Key", "expire-key-1")
      .send({
        items: [{ variantId: "v-mug-limited", qty: 1 }],
        address: sampleAddress,
        expectedTotal: 7000,
      });
    expect(aliceOrderRes.status).toBe(201);
    const orderId = aliceOrderRes.body.order.id as string;

    const mugWhileHeld = await request(app).get("/api/products/ceramic-mug");
    const heldVariant = mugWhileHeld.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-limited",
    );
    expect(heldVariant.stock).toBe(0);

    const earlySweep = await releaseExpiredReservations(db, new Date());
    expect(earlySweep).toEqual({ releasedCount: 0, cancelledOrderIds: [] });

    const futureDate = new Date(Date.now() + 31 * 60 * 1000);
    const expiredSweep = await releaseExpiredReservations(db, futureDate);
    expect(expiredSweep).toEqual({
      releasedCount: 1,
      cancelledOrderIds: [orderId],
    });

    const repeatSweep = await releaseExpiredReservations(db, futureDate);
    expect(repeatSweep).toEqual({ releasedCount: 0, cancelledOrderIds: [] });

    const aliceGetRes = await aliceAgent.get(`/api/orders/${orderId}`);
    expect(aliceGetRes.status).toBe(200);
    expect(aliceGetRes.body.order.status).toBe("cancelled");
    expect(aliceGetRes.body.order.reservationEnds).toBeUndefined();
    const expiredEvent = aliceGetRes.body.order.timeline.find(
      (e: { title: string }) => e.title === "Reservation expired",
    );
    expect(expiredEvent).toBeDefined();

    const mugAfterRelease = await request(app).get("/api/products/ceramic-mug");
    const releasedVariant = mugAfterRelease.body.product.variants.find(
      (v: { id: string }) => v.id === "v-mug-limited",
    );
    expect(releasedVariant.stock).toBe(1);

    const bobOrderRes = await bobAgent
      .post("/api/orders")
      .set("Idempotency-Key", "bob-after-release-1")
      .send({
        items: [{ variantId: "v-mug-limited", qty: 1 }],
        address: { ...sampleAddress, name: "Bob Smith" },
        expectedTotal: 7000,
      });
    expect(bobOrderRes.status).toBe(201);
  });
});
