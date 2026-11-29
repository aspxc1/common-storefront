import "dotenv/config";
import { sql } from "drizzle-orm";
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
import { categories, users } from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDbUrl)("admin catalogue, stock, and audit API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;
  let adminAgent: ReturnType<typeof request.agent>;
  let customerAgent: ReturnType<typeof request.agent>;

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
      sql`TRUNCATE TABLE audit_log, variants, products, categories, sessions, users CASCADE`,
    );

    await db.insert(categories).values({
      id: "Home",
      label: "Home",
      short: "Home",
      sub: "Lighting and living",
      icon: "lamp",
    });

    const adminHash = await hashPassword("admin-secret-123");
    const customerHash = await hashPassword("customer-secret-123");

    await db.insert(users).values([
      {
        name: "Store Admin",
        email: "admin@example.test",
        passwordHash: adminHash,
        role: "admin",
      },
      {
        name: "Regular Shopper",
        email: "customer@example.test",
        passwordHash: customerHash,
        role: "customer",
      },
    ]);

    adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post("/api/auth/login").send({
      email: "admin@example.test",
      password: "admin-secret-123",
    });
    expect(adminLogin.status).toBe(200);

    customerAgent = request.agent(app);
    const customerLogin = await customerAgent.post("/api/auth/login").send({
      email: "customer@example.test",
      password: "customer-secret-123",
    });
    expect(customerLogin.status).toBe(200);
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  test("admin routes deny anonymous (401) and customer (403) while preserving public 404", async () => {
    const anonRes = await request(app).get("/api/admin/products");
    expect(anonRes.status).toBe(401);
    expect(anonRes.body.error.code).toBe("UNAUTHENTICATED");

    const customerGetRes = await customerAgent.get("/api/admin/products");
    expect(customerGetRes.status).toBe(403);
    expect(customerGetRes.body.error.code).toBe("FORBIDDEN");

    const customerPostRes = await customerAgent
      .post("/api/admin/products")
      .send({});
    expect(customerPostRes.status).toBe(403);

    const customerAuditRes = await customerAgent.get("/api/admin/audit");
    expect(customerAuditRes.status).toBe(403);

    const missingRouteRes = await request(app).get("/api/nonexistent");
    expect(missingRouteRes.status).toBe(404);
    expect(missingRouteRes.body.error.code).toBe("NOT_FOUND");
  });

  test("admin can create and update a category", async () => {
    const createRes = await adminAgent.post("/api/admin/categories").send({
      id: "Studio",
      label: "Studio Objects",
      short: "Studio",
      sub: "Desk and lighting pieces",
      icon: "box",
    });
    expect(createRes.status).toBe(200);
    expect(createRes.body.category.id).toBe("Studio");
    expect(createRes.body.category.label).toBe("Studio Objects");

    const updateRes = await adminAgent.post("/api/admin/categories").send({
      id: "Studio",
      label: "Studio Living",
      short: "Studio",
      sub: "Desk and lighting pieces",
      icon: "lamp",
    });
    expect(updateRes.status).toBe(200);

    const listRes = await adminAgent.get("/api/admin/categories");
    expect(listRes.status).toBe(200);
    const items = listRes.body.items as {
      id: string;
      label: string;
      icon: string;
    }[];
    const studio = items.find((c) => c.id === "Studio");
    expect(studio).toBeDefined();
    expect(studio?.label).toBe("Studio Living");
    expect(studio?.icon).toBe("lamp");
  });

  test("product lifecycle: draft stays hidden, stock adjusts with guardrails, publish shows publicly, archive hides", async () => {
    const createPayload = {
      name: "Linen Desk Lamp",
      brand: "A ROOM OF YOUR OWN",
      category: "Home",
      price: 8900,
      image: "lamp",
      alt: "Warm linen shade desk lamp",
      colors: [
        ["Natural", "#dedbd0"],
        ["Charcoal", "#2b2b2b"],
      ],
      description: "",
      details: "Solid ash base with woven shade.",
      status: "draft",
      variants: [
        { sku: "cm-test-01", color: "Natural", size: "One size", stock: 4 },
        { sku: "cm-test-02", color: "Charcoal", size: "One size", stock: 2 },
      ],
    };

    const createRes = await adminAgent
      .post("/api/admin/products")
      .send(createPayload);
    expect(createRes.status).toBe(201);
    const createdProduct = createRes.body.product as {
      id: string;
      status: string;
      variants: { id: string; sku: string; stock: number }[];
    };
    expect(createdProduct.status).toBe("draft");
    expect(createdProduct.variants).toHaveLength(2);

    const firstVariant = createdProduct.variants.find(
      (v) => v.sku === "CM-TEST-01",
    );
    expect(firstVariant).toBeDefined();

    const adminListRes = await adminAgent.get("/api/admin/products");
    expect(adminListRes.status).toBe(200);
    const adminIds = (adminListRes.body.items as { id: string }[]).map(
      (p) => p.id,
    );
    expect(adminIds).toContain(createdProduct.id);

    const hiddenSearchRes = await request(app).get(
      "/api/products?q=Linen%20Desk%20Lamp",
    );
    expect(hiddenSearchRes.status).toBe(200);
    expect(hiddenSearchRes.body.total).toBe(0);

    const hiddenSlugRes = await request(app).get(
      `/api/products/${createdProduct.id}`,
    );
    expect(hiddenSlugRes.status).toBe(404);

    const adjustRes = await adminAgent
      .post(`/api/admin/variants/${firstVariant!.id}/stock-adjustments`)
      .send({ delta: 5, reason: "Restock delivery" });
    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.variant.stock).toBe(9);
    expect(adjustRes.body.variant.sku).toBe("CM-TEST-01");

    const negativeStockRes = await adminAgent
      .post(`/api/admin/variants/${firstVariant!.id}/stock-adjustments`)
      .send({ delta: -20, reason: "Too much removed" });
    expect(negativeStockRes.status).toBe(400);
    expect(negativeStockRes.body.error.code).toBe("VALIDATION");

    const blankReasonRes = await adminAgent
      .post(`/api/admin/variants/${firstVariant!.id}/stock-adjustments`)
      .send({ delta: 1, reason: "   " });
    expect(blankReasonRes.status).toBe(400);
    expect(blankReasonRes.body.error.code).toBe("VALIDATION");

    const updatedVariants = createdProduct.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.sku === "CM-TEST-01" ? "Natural" : "Charcoal",
      size: "One size",
      stock: v.sku === "CM-TEST-01" ? 9 : v.stock,
    }));

    const publishRes = await adminAgent
      .patch(`/api/admin/products/${createdProduct.id}`)
      .send({
        ...createPayload,
        description: "Warm matte desk lamp for reading tables.",
        status: "published",
        variants: updatedVariants,
      });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.product.status).toBe("published");

    const publicSearchRes = await request(app).get(
      "/api/products?q=Linen%20Desk%20Lamp",
    );
    expect(publicSearchRes.status).toBe(200);
    expect(publicSearchRes.body.total).toBe(1);
    expect(publicSearchRes.body.items[0].id).toBe(createdProduct.id);

    const publicSlugRes = await request(app).get(
      `/api/products/${createdProduct.id}`,
    );
    expect(publicSlugRes.status).toBe(200);

    const archiveRes = await adminAgent
      .patch(`/api/admin/products/${createdProduct.id}`)
      .send({
        ...createPayload,
        description: "Warm matte desk lamp for reading tables.",
        status: "archived",
        variants: updatedVariants,
      });
    expect(archiveRes.status).toBe(200);

    const archivedPublicRes = await request(app).get(
      `/api/products/${createdProduct.id}`,
    );
    expect(archivedPublicRes.status).toBe(404);
  });

  test("publish gate rejects incomplete products and duplicate SKU returns 409 CONFLICT", async () => {
    const missingDescRes = await adminAgent.post("/api/admin/products").send({
      name: "Incomplete Lamp",
      brand: "COMMON",
      category: "Home",
      price: 4500,
      image: "lamp",
      description: "   ",
      status: "published",
      variants: [
        { sku: "CM-INC-01", color: "Natural", size: "One size", stock: 3 },
      ],
    });
    expect(missingDescRes.status).toBe(400);
    expect(missingDescRes.body.error.code).toBe("VALIDATION");

    const badImageRes = await adminAgent.post("/api/admin/products").send({
      name: "Bad Image Lamp",
      brand: "COMMON",
      category: "Home",
      price: 4500,
      image: "not-a-real-asset",
      description: "Valid description",
      status: "draft",
      variants: [
        { sku: "CM-IMG-01", color: "Natural", size: "One size", stock: 3 },
      ],
    });
    expect(badImageRes.status).toBe(400);
    expect(badImageRes.body.error.code).toBe("VALIDATION");

    const firstRes = await adminAgent.post("/api/admin/products").send({
      name: "First Lamp",
      brand: "COMMON",
      category: "Home",
      price: 5500,
      image: "lamp",
      description: "First product with this SKU.",
      status: "draft",
      variants: [
        { sku: "CM-DUP-01", color: "Natural", size: "One size", stock: 5 },
      ],
    });
    expect(firstRes.status).toBe(201);

    const dupSkuRes = await adminAgent.post("/api/admin/products").send({
      name: "Second Lamp",
      brand: "COMMON",
      category: "Home",
      price: 6500,
      image: "lamp",
      description: "Reuses an existing SKU.",
      status: "draft",
      variants: [
        { sku: "cm-dup-01", color: "Black", size: "One size", stock: 2 },
      ],
    });
    expect(dupSkuRes.status).toBe(409);
    expect(dupSkuRes.body.error.code).toBe("CONFLICT");
  });

  test("audit log attributes admin actions with non-empty details and timestamps", async () => {
    const catRes = await adminAgent.post("/api/admin/categories").send({
      id: "Desk",
      label: "Desk",
      short: "Desk",
      sub: "Writing tools",
      icon: "box",
    });
    expect(catRes.status).toBe(200);

    const productRes = await adminAgent.post("/api/admin/products").send({
      name: "Ceramic Tray",
      brand: "COMMON",
      category: "Desk",
      price: 3200,
      image: "lamp",
      description: "Matte stoneware catchall tray.",
      status: "draft",
      variants: [
        { sku: "CM-TRAY-01", color: "Chalk", size: "One size", stock: 10 },
      ],
    });
    expect(productRes.status).toBe(201);
    const created = productRes.body.product as {
      id: string;
      variants: { id: string }[];
    };

    const stockRes = await adminAgent
      .post(`/api/admin/variants/${created.variants[0].id}/stock-adjustments`)
      .send({ delta: -2, reason: "Damaged box" });
    expect(stockRes.status).toBe(200);

    const updateRes = await adminAgent
      .patch(`/api/admin/products/${created.id}`)
      .send({
        name: "Ceramic Tray",
        brand: "COMMON",
        category: "Desk",
        price: 3200,
        image: "lamp",
        description: "Matte stoneware catchall tray.",
        status: "published",
        variants: [
          {
            id: created.variants[0].id,
            sku: "CM-TRAY-01",
            color: "Chalk",
            size: "One size",
            stock: 8,
          },
        ],
      });
    expect(updateRes.status).toBe(200);

    const auditRes = await adminAgent.get("/api/admin/audit");
    expect(auditRes.status).toBe(200);

    const entries = auditRes.body.items as {
      id: string;
      date: string;
      actor: string;
      action: string;
      detail: string;
    }[];
    expect(entries).toHaveLength(4);

    const actions: string[] = [];
    for (const entry of entries) {
      expect(entry.actor).toBe("Store Admin");
      expect(entry.detail.trim().length).toBeGreaterThan(0);
      expect(Number.isNaN(Date.parse(entry.date))).toBe(false);
      actions.push(entry.action);
    }

    expect(actions).toContain("Save category");
    expect(actions).toContain("Create product");
    expect(actions).toContain("Adjust stock");
    expect(actions).toContain("Update product");
  });
});
