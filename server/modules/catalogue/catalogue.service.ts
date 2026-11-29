import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../db/index.ts";
import { categories, products, variants } from "../../db/schema.ts";
import { AppError } from "../../errors.ts";
import { getActiveReservedMap } from "../orders/orders.service.ts";

export interface PublicVariantDto {
  id: string;
  sku: string;
  color: string;
  size: string;
  stock: number;
  price?: number;
}

export interface PublicProductDto {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  image: string;
  alt: string;
  colors: [string, string][];
  sizes?: string[];
  badge?: string;
  new: number;
  description: string;
  details: string;
  status: "published";
  variants: PublicVariantDto[];
}

export interface PublicCategoryDto {
  id: string;
  label: string;
  short: string;
  sub: string;
  icon: string;
}

const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

export const productListQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(150).optional()),
  category: z.preprocess(emptyToUndefined, z.string().trim().max(64).optional()),
  price: z.preprocess(
    emptyToUndefined,
    z.enum(["all", "under50", "50to100", "over100"]).default("all"),
  ),
  size: z.preprocess(emptyToUndefined, z.string().trim().max(32).optional()),
  stock: z.preprocess(
    emptyToUndefined,
    z.enum(["all", "available"]).default("all"),
  ),
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(["featured", "new", "price-low", "price-high"]).default("featured"),
  ),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  pageSize: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(24).default(6),
  ),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

function escapeLike(term: string) {
  return term.replace(/[\\%_]/g, "\\$&");
}

function toPublicVariant(
  v: typeof variants.$inferSelect,
  reservedMap: Map<string, number>,
): PublicVariantDto {
  const reserved = reservedMap.get(v.id) ?? 0;
  return {
    id: v.id,
    sku: v.sku,
    color: v.color,
    size: v.size,
    stock: Math.max(0, v.onHand - reserved),
    ...(v.priceCents !== null ? { price: v.priceCents } : {}),
  };
}

/** Map a published DB product row and its variants into the storefront Product shape. */
export function toPublicProduct(
  row: typeof products.$inferSelect,
  variantRows: (typeof variants.$inferSelect)[],
  reservedMap: Map<string, number> = new Map<string, number>(),
): PublicProductDto {
  const publicVariants: PublicVariantDto[] = [];
  for (const v of variantRows) {
    publicVariants.push(toPublicVariant(v, reservedMap));
  }
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.categoryId,
    price: row.priceCents,
    image: row.image,
    alt: row.alt,
    colors: row.colors,
    ...(row.sizes ? { sizes: row.sizes } : {}),
    ...(row.badge ? { badge: row.badge } : {}),
    new: row.newRank,
    description: row.description,
    details: row.details,
    status: "published",
    variants: publicVariants,
  };
}

export async function listCategories(db: Db): Promise<PublicCategoryDto[]> {
  const rows = await db.select().from(categories).orderBy(asc(categories.id));
  return rows.map((c) => ({
    id: c.id,
    label: c.label,
    short: c.short,
    sub: c.sub,
    icon: c.icon,
  }));
}

export async function listPublicProducts(db: Db, query: ProductListQuery) {
  const conditions: SQL[] = [eq(products.status, "published")];

  const activeCategory =
    query.category && query.category !== "All" ? query.category : undefined;
  if (activeCategory) {
    conditions.push(eq(products.categoryId, activeCategory));
  }

  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const searchCond = or(
      sql`${products.name} ILIKE ${pattern} ESCAPE '\\'`,
      sql`${products.brand} ILIKE ${pattern} ESCAPE '\\'`,
      sql`${products.description} ILIKE ${pattern} ESCAPE '\\'`,
    );
    if (searchCond) conditions.push(searchCond);
  }

  if (query.price === "under50") {
    conditions.push(sql`${products.priceCents} < 5000`);
  } else if (query.price === "50to100") {
    conditions.push(sql`${products.priceCents} >= 5000 AND ${products.priceCents} <= 10000`);
  } else if (query.price === "over100") {
    conditions.push(sql`${products.priceCents} > 10000`);
  }

  if (query.stock === "available") {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM variants v WHERE v.product_id = ${products.id} AND v.on_hand - COALESCE((SELECT SUM(sr.qty) FROM stock_reservations sr WHERE sr.variant_id = v.id AND sr.status = 'active' AND sr.expires_at > NOW()), 0) > 0)`,
    );
  }

  if (query.size) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM variants v WHERE v.product_id = ${products.id} AND v.size = ${query.size} AND v.on_hand - COALESCE((SELECT SUM(sr.qty) FROM stock_reservations sr WHERE sr.variant_id = v.id AND sr.status = 'active' AND sr.expires_at > NOW()), 0) > 0)`,
    );
  }

  const whereClause = and(...conditions);

  const orderByClauses =
    query.sort === "price-low"
      ? [asc(products.priceCents), asc(products.id)]
      : query.sort === "price-high"
        ? [desc(products.priceCents), asc(products.id)]
        : [desc(products.newRank), asc(products.id)];

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .where(whereClause);
  const total = countRow?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / query.pageSize));
  const safePage = Math.min(query.page, pages);
  const offset = (safePage - 1) * query.pageSize;

  const productRows = await db
    .select()
    .from(products)
    .where(whereClause)
    .orderBy(...orderByClauses)
    .limit(query.pageSize)
    .offset(offset);

  const variantRows = productRows.length
    ? await db
        .select()
        .from(variants)
        .where(inArray(variants.productId, productRows.map((p) => p.id)))
        .orderBy(asc(variants.id))
    : [];

  const reservedMap = await getActiveReservedMap(
    db,
    variantRows.map((v) => v.id),
  );

  const variantsByProduct = new Map<string, (typeof variants.$inferSelect)[]>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId);
    if (list) list.push(v);
    else variantsByProduct.set(v.productId, [v]);
  }

  const items = productRows.map((p) =>
    toPublicProduct(p, variantsByProduct.get(p.id) ?? [], reservedMap),
  );

  const categoryCountRows = await db
    .select({
      categoryId: products.categoryId,
      count: sql<number>`count(*)::int`,
    })
    .from(products)
    .where(eq(products.status, "published"))
    .groupBy(products.categoryId);

  const categoryCounts: Record<string, number> = { All: 0 };
  for (const row of categoryCountRows) {
    categoryCounts[row.categoryId] = row.count;
    categoryCounts.All += row.count;
  }

  const sizeRows = await db
    .select({ sizes: products.sizes })
    .from(products)
    .where(
      activeCategory
        ? and(eq(products.status, "published"), eq(products.categoryId, activeCategory))
        : eq(products.status, "published"),
    );

  const availableSizes = Array.from(
    new Set(sizeRows.flatMap((r) => r.sizes ?? [])),
  );

  return {
    items,
    total,
    page: safePage,
    pageSize: query.pageSize,
    pages,
    categoryCounts,
    availableSizes,
  };
}

export async function getPublicProductBySlug(
  db: Db,
  slug: string,
): Promise<{ product: PublicProductDto }> {
  const [productRow] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, slug), eq(products.status, "published")))
    .limit(1);

  if (!productRow) {
    throw new AppError(404, "NOT_FOUND", "Product not found.");
  }

  const variantRows = await db
    .select()
    .from(variants)
    .where(eq(variants.productId, productRow.id))
    .orderBy(asc(variants.id));

  const reservedMap = await getActiveReservedMap(
    db,
    variantRows.map((v) => v.id),
  );

  return { product: toPublicProduct(productRow, variantRows, reservedMap) };
}
