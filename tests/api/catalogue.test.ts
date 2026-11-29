import "dotenv/config";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Express } from "express";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import { categories, products, variants } from "../../server/db/schema.ts";
import { departments, initialProducts } from "../../src/data/catalog.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDbUrl)("public catalogue API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;

  beforeAll(async () => {
    const conn = createDb(testDbUrl!);
    pool = conn.pool;
    db = conn.db;

    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });
    await db.execute(
      sql`TRUNCATE TABLE variants, products, categories CASCADE`,
    );

    await db.insert(categories).values(
      departments.map((d) => ({
        id: d.id,
        label: d.label,
        short: d.short,
        sub: d.sub,
        icon: d.icon,
      })),
    );

    await db.insert(products).values([
      ...initialProducts.map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        categoryId: p.category,
        priceCents: p.price,
        image: p.image,
        alt: p.alt,
        colors: p.colors,
        sizes: p.sizes ?? null,
        badge: p.badge ?? null,
        newRank: p.new,
        description: p.description,
        details: p.details,
        status: p.status,
      })),
      {
        id: "draft-lamp",
        name: "Secret draft lamp",
        brand: "A ROOM OF YOUR OWN",
        categoryId: "Home",
        priceCents: 4500,
        image: "lamp",
        alt: "Draft lamp",
        colors: [["Slate", "#444444"]],
        sizes: null,
        badge: null,
        newRank: 99,
        description: "Unpublished draft item",
        details: "Should never appear in public reads.",
        status: "draft",
      },
      {
        id: "archived-chair",
        name: "Old archived chair",
        brand: "A ROOM OF YOUR OWN",
        categoryId: "Home",
        priceCents: 19900,
        image: "chair",
        alt: "Archived chair",
        colors: [["Moss", "#667766"]],
        sizes: null,
        badge: null,
        newRank: 98,
        description: "Archived item",
        details: "Should never appear in public reads.",
        status: "archived",
      },
    ]);

    await db.insert(variants).values([
      ...initialProducts.flatMap((p) =>
        p.variants.map((v) => ({
          id: v.id,
          productId: p.id,
          sku: v.sku,
          color: v.color,
          size: v.size,
          onHand: v.stock,
          priceCents: v.price ?? null,
        })),
      ),
      {
        id: "draft-lamp-0-0",
        productId: "draft-lamp",
        sku: "CM-DRAFT-01",
        color: "Slate",
        size: "One size",
        onHand: 5,
        priceCents: null,
      },
      {
        id: "archived-chair-0-0",
        productId: "archived-chair",
        sku: "CM-ARCH-01",
        color: "Moss",
        size: "One size",
        onHand: 5,
        priceCents: null,
      },
    ]);

    app = createApp(db);
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  test("GET /api/categories returns seeded departments", async () => {
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(200);
    const ids: string[] = [];
    for (const c of res.body.items as { id: string }[]) {
      ids.push(c.id);
    }
    expect(ids).toEqual(["Clothing", "Everyday", "Home", "Tech"]);
  });

  test("GET /api/products excludes draft/archived and paginates deterministically", async () => {
    const page1Res = await request(app).get("/api/products?page=1");
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.total).toBe(10);
    expect(page1Res.body.pages).toBe(2);
    expect(page1Res.body.page).toBe(1);
    expect(page1Res.body.items).toHaveLength(6);
    expect(page1Res.body.categoryCounts.All).toBe(10);
    for (const p of page1Res.body.items as { status: string }[]) {
      expect(p.status).toBe("published");
    }

    const page2Res = await request(app).get("/api/products?page=2");
    expect(page2Res.status).toBe(200);
    expect(page2Res.body.page).toBe(2);
    expect(page2Res.body.items).toHaveLength(4);
  });

  test("GET /api/products supports combined search, filters, and sort", async () => {
    const res = await request(app).get(
      "/api/products?category=Clothing&price=over100&size=40&stock=available&q=runner&sort=price-low",
    );
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].id).toBe("everyday-runner");
    expect(res.body.availableSizes).toContain("40");

    const highRes = await request(app).get(
      "/api/products?sort=price-high&pageSize=10",
    );
    expect(highRes.status).toBe(200);
    const highItems = highRes.body.items as { price: number }[];
    expect(highItems[0].price).toBeGreaterThanOrEqual(
      highItems[highItems.length - 1].price,
    );
  });

  test("GET /api/products rejects invalid query parameters with 400 VALIDATION", async () => {
    const res = await request(app).get("/api/products?page=0&sort=bogus");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION");
    expect(res.body.error.fieldErrors.page).toBeTruthy();
    expect(res.body.error.fieldErrors.sort).toBeTruthy();
  });

  test("GET /api/products/:slug returns published product and 404 for draft/archived/missing", async () => {
    const okRes = await request(app).get("/api/products/everyday-runner");
    expect(okRes.status).toBe(200);
    expect(okRes.body.product.id).toBe("everyday-runner");
    expect(okRes.body.product.variants).toHaveLength(7);

    for (const slug of ["draft-lamp", "archived-chair", "does-not-exist"]) {
      const res = await request(app).get(`/api/products/${slug}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    }
  });
});
