import "dotenv/config";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import { categories, products, variants } from "../../server/db/schema.ts";
import { departments, initialProducts } from "../../src/data/catalog.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;

if (!testDbUrl) {
  test("catalogue integration tests skipped without TEST_DATABASE_URL", (t) => {
    t.skip("TEST_DATABASE_URL is not configured");
  });
} else {
  const { pool, db } = createDb(testDbUrl);
  let baseUrl = "";
  let closeServer: () => Promise<void> = async () => {};

  before(async () => {
    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE TABLE variants, products, categories CASCADE`);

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

    const app = createApp(db as Db);
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    closeServer = () => new Promise<void>((resolve) => server.close(() => resolve()));
  });

  after(async () => {
    await closeServer();
    await pool.end();
  });

  test("GET /api/categories returns seeded departments", async () => {
    const res = await fetch(`${baseUrl}/api/categories`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { items: { id: string }[] };
    assert.equal(body.items.length, 4);
    assert.deepEqual(
      body.items.map((c) => c.id),
      ["Clothing", "Everyday", "Home", "Tech"],
    );
  });

  test("GET /api/products excludes draft/archived and paginates deterministically", async () => {
    const page1Res = await fetch(`${baseUrl}/api/products?page=1`);
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      items: { id: string; status: string }[];
      total: number;
      page: number;
      pages: number;
      categoryCounts: Record<string, number>;
    };
    assert.equal(page1.total, 10);
    assert.equal(page1.pages, 2);
    assert.equal(page1.page, 1);
    assert.equal(page1.items.length, 6);
    assert.equal(page1.categoryCounts.All, 10);
    assert.ok(page1.items.every((p) => p.status === "published"));

    const page2Res = await fetch(`${baseUrl}/api/products?page=2`);
    assert.equal(page2Res.status, 200);
    const page2 = (await page2Res.json()) as { items: { id: string }[]; page: number };
    assert.equal(page2.page, 2);
    assert.equal(page2.items.length, 4);
  });

  test("GET /api/products supports combined search, filters, and sort", async () => {
    const res = await fetch(
      `${baseUrl}/api/products?category=Clothing&price=over100&size=40&stock=available&q=runner&sort=price-low`,
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      items: { id: string }[];
      total: number;
      availableSizes: string[];
    };
    assert.equal(body.total, 1);
    assert.equal(body.items[0]?.id, "everyday-runner");
    assert.ok(body.availableSizes.includes("40"));

    const highRes = await fetch(`${baseUrl}/api/products?sort=price-high&pageSize=10`);
    const highBody = (await highRes.json()) as { items: { price: number }[] };
    assert.ok(highBody.items[0].price >= highBody.items[highBody.items.length - 1].price);
  });

  test("GET /api/products rejects invalid query parameters with 400 VALIDATION", async () => {
    const res = await fetch(`${baseUrl}/api/products?page=0&sort=bogus`);
    assert.equal(res.status, 400);
    const body = (await res.json()) as {
      error: { code: string; fieldErrors?: Record<string, string[]> };
    };
    assert.equal(body.error.code, "VALIDATION");
    assert.ok(body.error.fieldErrors?.page);
    assert.ok(body.error.fieldErrors?.sort);
  });

  test("GET /api/products/:slug returns published product and 404 for draft/archived/missing", async () => {
    const okRes = await fetch(`${baseUrl}/api/products/everyday-runner`);
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as {
      product: { id: string; variants: unknown[] };
    };
    assert.equal(okBody.product.id, "everyday-runner");
    assert.equal(okBody.product.variants.length, 7);

    for (const slug of ["draft-lamp", "archived-chair", "does-not-exist"]) {
      const res = await fetch(`${baseUrl}/api/products/${slug}`);
      assert.equal(res.status, 404);
      const body = (await res.json()) as { error: { code: string } };
      assert.equal(body.error.code, "NOT_FOUND");
    }
  });
}
