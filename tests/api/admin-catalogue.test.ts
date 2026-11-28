import "dotenv/config";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import { categories, users } from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";

function getCookiePair(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  assert.ok(setCookie, "Expected Set-Cookie header");
  const semicolonIndex = setCookie.indexOf(";");
  if (semicolonIndex === -1) {
    return setCookie;
  }
  return setCookie.slice(0, semicolonIndex);
}

const testDbUrl = process.env.TEST_DATABASE_URL;

if (!testDbUrl) {
  test("admin catalogue integration tests skipped without TEST_DATABASE_URL", (t) => {
    t.skip("TEST_DATABASE_URL is not configured");
  });
} else {
  const { pool, db } = createDb(testDbUrl);
  let baseUrl = "";
  let closeServer: () => Promise<void> = async () => {};
  let adminCookie = "";
  let customerCookie = "";

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200);
    return getCookiePair(res);
  }

  before(async () => {
    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });

    const app = createApp(db as Db, { appUrl: "http://127.0.0.1:4173" });
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    closeServer = () =>
      new Promise<void>((resolve) => server.close(() => resolve()));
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

    adminCookie = await loginAs("admin@example.test", "admin-secret-123");
    customerCookie = await loginAs("customer@example.test", "customer-secret-123");
  });

  after(async () => {
    await closeServer();
    await pool.end();
  });

  test("admin routes deny anonymous (401) and customer (403) while preserving public 404", async () => {
    const anonRes = await fetch(`${baseUrl}/api/admin/products`);
    assert.equal(anonRes.status, 401);
    const anonBody = (await anonRes.json()) as { error: { code: string } };
    assert.equal(anonBody.error.code, "UNAUTHENTICATED");

    const customerGetRes = await fetch(`${baseUrl}/api/admin/products`, {
      headers: { Cookie: customerCookie },
    });
    assert.equal(customerGetRes.status, 403);
    const customerGetBody = (await customerGetRes.json()) as {
      error: { code: string };
    };
    assert.equal(customerGetBody.error.code, "FORBIDDEN");

    const customerPostRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: customerCookie,
      },
      body: JSON.stringify({}),
    });
    assert.equal(customerPostRes.status, 403);

    const customerAuditRes = await fetch(`${baseUrl}/api/admin/audit`, {
      headers: { Cookie: customerCookie },
    });
    assert.equal(customerAuditRes.status, 403);

    const missingRouteRes = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(missingRouteRes.status, 404);
    const missingBody = (await missingRouteRes.json()) as {
      error: { code: string };
    };
    assert.equal(missingBody.error.code, "NOT_FOUND");
  });

  test("admin can create and update a category", async () => {
    const createRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        id: "Studio",
        label: "Studio Objects",
        short: "Studio",
        sub: "Desk and lighting pieces",
        icon: "box",
      }),
    });
    assert.equal(createRes.status, 200);
    const createBody = (await createRes.json()) as {
      category: { id: string; label: string };
    };
    assert.equal(createBody.category.id, "Studio");
    assert.equal(createBody.category.label, "Studio Objects");

    const updateRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        id: "Studio",
        label: "Studio Living",
        short: "Studio",
        sub: "Desk and lighting pieces",
        icon: "lamp",
      }),
    });
    assert.equal(updateRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/admin/categories`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      items: { id: string; label: string; icon: string }[];
    };
    const studio = listBody.items.find((c) => c.id === "Studio");
    assert.ok(studio);
    assert.equal(studio.label, "Studio Living");
    assert.equal(studio.icon, "lamp");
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
        {
          sku: "cm-test-01",
          color: "Natural",
          size: "One size",
          stock: 4,
        },
        {
          sku: "cm-test-02",
          color: "Charcoal",
          size: "One size",
          stock: 2,
        },
      ],
    };

    const createRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify(createPayload),
    });
    assert.equal(createRes.status, 201);
    const createBody = (await createRes.json()) as {
      product: {
        id: string;
        status: string;
        variants: { id: string; sku: string; stock: number }[];
      };
    };
    const createdProduct = createBody.product;
    assert.equal(createdProduct.status, "draft");
    assert.equal(createdProduct.variants.length, 2);

    const firstVariant = createdProduct.variants.find(
      (v) => v.sku === "CM-TEST-01",
    );
    assert.ok(firstVariant, "Expected SKU to normalize to uppercase");

    const adminListRes = await fetch(`${baseUrl}/api/admin/products`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminListRes.status, 200);
    const adminListBody = (await adminListRes.json()) as {
      items: { id: string }[];
    };
    assert.ok(adminListBody.items.some((p) => p.id === createdProduct.id));

    const hiddenSearchRes = await fetch(
      `${baseUrl}/api/products?q=Linen%20Desk%20Lamp`,
    );
    assert.equal(hiddenSearchRes.status, 200);
    const hiddenSearchBody = (await hiddenSearchRes.json()) as { total: number };
    assert.equal(hiddenSearchBody.total, 0);

    const hiddenSlugRes = await fetch(
      `${baseUrl}/api/products/${createdProduct.id}`,
    );
    assert.equal(hiddenSlugRes.status, 404);

    const adjustRes = await fetch(
      `${baseUrl}/api/admin/variants/${firstVariant.id}/stock-adjustments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ delta: 5, reason: "Restock delivery" }),
      },
    );
    assert.equal(adjustRes.status, 200);
    const adjustBody = (await adjustRes.json()) as {
      variant: { stock: number; sku: string };
    };
    assert.equal(adjustBody.variant.stock, 9);
    assert.equal(adjustBody.variant.sku, "CM-TEST-01");

    const negativeStockRes = await fetch(
      `${baseUrl}/api/admin/variants/${firstVariant.id}/stock-adjustments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ delta: -20, reason: "Too much removed" }),
      },
    );
    assert.equal(negativeStockRes.status, 400);
    const negativeBody = (await negativeStockRes.json()) as {
      error: { code: string };
    };
    assert.equal(negativeBody.error.code, "VALIDATION");

    const blankReasonRes = await fetch(
      `${baseUrl}/api/admin/variants/${firstVariant.id}/stock-adjustments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ delta: 1, reason: "   " }),
      },
    );
    assert.equal(blankReasonRes.status, 400);
    const blankReasonBody = (await blankReasonRes.json()) as {
      error: { code: string };
    };
    assert.equal(blankReasonBody.error.code, "VALIDATION");

    const publishRes = await fetch(
      `${baseUrl}/api/admin/products/${createdProduct.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          ...createPayload,
          description: "Warm matte desk lamp for reading tables.",
          status: "published",
          variants: createdProduct.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            color: v.sku === "CM-TEST-01" ? "Natural" : "Charcoal",
            size: "One size",
            stock: v.sku === "CM-TEST-01" ? 9 : v.stock,
          })),
        }),
      },
    );
    assert.equal(publishRes.status, 200);
    const publishBody = (await publishRes.json()) as {
      product: { status: string };
    };
    assert.equal(publishBody.product.status, "published");

    const publicSearchRes = await fetch(
      `${baseUrl}/api/products?q=Linen%20Desk%20Lamp`,
    );
    assert.equal(publicSearchRes.status, 200);
    const publicSearchBody = (await publicSearchRes.json()) as {
      total: number;
      items: { id: string }[];
    };
    assert.equal(publicSearchBody.total, 1);
    assert.equal(publicSearchBody.items[0]?.id, createdProduct.id);

    const publicSlugRes = await fetch(
      `${baseUrl}/api/products/${createdProduct.id}`,
    );
    assert.equal(publicSlugRes.status, 200);

    const archiveRes = await fetch(
      `${baseUrl}/api/admin/products/${createdProduct.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          ...createPayload,
          description: "Warm matte desk lamp for reading tables.",
          status: "archived",
          variants: createdProduct.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            color: v.sku === "CM-TEST-01" ? "Natural" : "Charcoal",
            size: "One size",
            stock: v.sku === "CM-TEST-01" ? 9 : v.stock,
          })),
        }),
      },
    );
    assert.equal(archiveRes.status, 200);

    const archivedPublicRes = await fetch(
      `${baseUrl}/api/products/${createdProduct.id}`,
    );
    assert.equal(archivedPublicRes.status, 404);
  });

  test("publish gate rejects incomplete products and duplicate SKU returns 409 CONFLICT", async () => {
    const missingDescRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Incomplete Lamp",
        brand: "COMMON",
        category: "Home",
        price: 4500,
        image: "lamp",
        description: "   ",
        status: "published",
        variants: [
          {
            sku: "CM-INC-01",
            color: "Natural",
            size: "One size",
            stock: 3,
          },
        ],
      }),
    });
    assert.equal(missingDescRes.status, 400);
    const missingDescBody = (await missingDescRes.json()) as {
      error: { code: string };
    };
    assert.equal(missingDescBody.error.code, "VALIDATION");

    const badImageRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Bad Image Lamp",
        brand: "COMMON",
        category: "Home",
        price: 4500,
        image: "not-a-real-asset",
        description: "Valid description",
        status: "draft",
        variants: [
          {
            sku: "CM-IMG-01",
            color: "Natural",
            size: "One size",
            stock: 3,
          },
        ],
      }),
    });
    assert.equal(badImageRes.status, 400);
    const badImageBody = (await badImageRes.json()) as {
      error: { code: string };
    };
    assert.equal(badImageBody.error.code, "VALIDATION");

    const firstRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "First Lamp",
        brand: "COMMON",
        category: "Home",
        price: 5500,
        image: "lamp",
        description: "First product with this SKU.",
        status: "draft",
        variants: [
          {
            sku: "CM-DUP-01",
            color: "Natural",
            size: "One size",
            stock: 5,
          },
        ],
      }),
    });
    assert.equal(firstRes.status, 201);

    const dupSkuRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Second Lamp",
        brand: "COMMON",
        category: "Home",
        price: 6500,
        image: "lamp",
        description: "Reuses an existing SKU.",
        status: "draft",
        variants: [
          {
            sku: "cm-dup-01",
            color: "Black",
            size: "One size",
            stock: 2,
          },
        ],
      }),
    });
    assert.equal(dupSkuRes.status, 409);
    const dupBody = (await dupSkuRes.json()) as { error: { code: string } };
    assert.equal(dupBody.error.code, "CONFLICT");
  });

  test("audit log attributes admin actions with non-empty details and timestamps", async () => {
    const catRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        id: "Desk",
        label: "Desk",
        short: "Desk",
        sub: "Writing tools",
        icon: "box",
      }),
    });
    assert.equal(catRes.status, 200);

    const productRes = await fetch(`${baseUrl}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Ceramic Tray",
        brand: "COMMON",
        category: "Desk",
        price: 3200,
        image: "lamp",
        description: "Matte stoneware catchall tray.",
        status: "draft",
        variants: [
          {
            sku: "CM-TRAY-01",
            color: "Chalk",
            size: "One size",
            stock: 10,
          },
        ],
      }),
    });
    assert.equal(productRes.status, 201);
    const created = (await productRes.json()) as {
      product: { id: string; variants: { id: string; sku: string }[] };
    };

    const stockRes = await fetch(
      `${baseUrl}/api/admin/variants/${created.product.variants[0].id}/stock-adjustments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ delta: -2, reason: "Damaged box" }),
      },
    );
    assert.equal(stockRes.status, 200);

    const updateRes = await fetch(
      `${baseUrl}/api/admin/products/${created.product.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          name: "Ceramic Tray",
          brand: "COMMON",
          category: "Desk",
          price: 3200,
          image: "lamp",
          description: "Matte stoneware catchall tray.",
          status: "published",
          variants: [
            {
              id: created.product.variants[0].id,
              sku: "CM-TRAY-01",
              color: "Chalk",
              size: "One size",
              stock: 8,
            },
          ],
        }),
      },
    );
    assert.equal(updateRes.status, 200);

    const auditRes = await fetch(`${baseUrl}/api/admin/audit`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(auditRes.status, 200);
    const auditBody = (await auditRes.json()) as {
      items: {
        id: string;
        date: string;
        actor: string;
        action: string;
        detail: string;
      }[];
    };

    assert.equal(auditBody.items.length, 4);
    for (const entry of auditBody.items) {
      assert.equal(entry.actor, "Store Admin");
      assert.ok(entry.detail.trim().length > 0);
      assert.ok(!Number.isNaN(Date.parse(entry.date)));
    }

    const actions = auditBody.items.map((e) => e.action);
    assert.ok(actions.includes("Save category"));
    assert.ok(actions.includes("Create product"));
    assert.ok(actions.includes("Adjust stock"));
    assert.ok(actions.includes("Update product"));
  });
}
