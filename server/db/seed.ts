import "dotenv/config";
import { departments, initialProducts } from "../../src/data/catalog.ts";
import { createDb } from "./index.ts";
import { categories, products, variants } from "./schema.ts";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed the database.");
}

const { pool, db } = createDb(databaseUrl);
try {
  await db
    .insert(categories)
    .values(
      departments.map((d) => ({
        id: d.id,
        label: d.label,
        short: d.short,
        sub: d.sub,
        icon: d.icon,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(products)
    .values(
      initialProducts.map((p) => ({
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
    )
    .onConflictDoNothing();

  const variantRows = initialProducts.flatMap((p) =>
    p.variants.map((v) => ({
      id: v.id,
      productId: p.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      onHand: v.stock,
      priceCents: v.price ?? null,
    })),
  );

  await db.insert(variants).values(variantRows).onConflictDoNothing();

  console.log(
    `Seed complete (${departments.length} categories, ${initialProducts.length} products, ${variantRows.length} variants).`,
  );
} finally {
  await pool.end();
}
