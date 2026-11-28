import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../db/index.ts";
import { auditLog, categories, products, variants } from "../../db/schema.ts";
import { AppError } from "../../errors.ts";
import type { SessionUser } from "../auth/session.ts";

export const ALLOWED_IMAGE_KEYS = new Set([
  "headphones",
  "sneaker",
  "lamp",
  "backpack",
  "sweatshirt",
  "camera",
  "watch",
  "skincare",
  "sunglasses",
  "chair",
]);

export interface AdminCategoryDto {
  id: string;
  label: string;
  short: string;
  sub: string;
  icon: string;
}

export interface AdminVariantDto {
  id: string;
  sku: string;
  color: string;
  size: string;
  stock: number;
  price?: number;
}

export interface AdminProductDto {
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
  status: "draft" | "published" | "archived";
  variants: AdminVariantDto[];
}

export interface AuditEntryDto {
  id: string;
  date: string;
  actor: string;
  action: string;
  detail: string;
}

export const saveCategorySchema = z.object({
  id: z.string().trim().min(1, "Enter a department id.").max(64),
  label: z.string().trim().min(1, "Enter a department name.").max(100),
  short: z.string().trim().min(1, "Enter a short name.").max(60),
  sub: z.string().trim().max(200).default(""),
  icon: z.string().trim().max(40).default("box"),
});

const adminVariantSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  sku: z.string().trim().min(1, "Every variant needs a SKU.").max(64),
  color: z.string().trim().min(1, "Every variant needs a color.").max(60),
  size: z.string().trim().min(1, "Every variant needs a size.").max(40),
  stock: z
    .number()
    .int("Stock must be a whole number.")
    .min(0, "Stock cannot be negative."),
  price: z
    .number()
    .int("Variant price must be in whole cents.")
    .min(1, "Variant price must be greater than zero.")
    .optional(),
});

export const saveProductSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1, "Add a product name.").max(150),
  brand: z.string().trim().min(1, "Add a brand name.").max(100),
  category: z.string().trim().min(1, "Choose a department.").max(64),
  price: z
    .number()
    .int("Price must be in whole cents.")
    .min(1, "Add a valid price."),
  image: z.string().trim().max(120).default(""),
  alt: z.string().trim().max(300).default(""),
  colors: z
    .array(z.tuple([z.string().trim().min(1), z.string().trim().min(1)]))
    .default([["Natural", "#dedbd0"]]),
  sizes: z.array(z.string().trim().min(1)).optional(),
  badge: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).default(""),
  details: z.string().trim().max(4000).default(""),
  status: z.enum(["draft", "published", "archived"]),
  variants: z
    .array(adminVariantSchema)
    .min(1, "Add at least one variant with a SKU."),
});

export const adjustStockSchema = z.object({
  delta: z
    .number()
    .int("Use a whole-number adjustment.")
    .refine((n) => n !== 0, "Adjustment cannot be zero."),
  reason: z
    .string()
    .trim()
    .min(1, "Explain the reason for this stock adjustment.")
    .max(300),
});

export type SaveCategoryInput = z.infer<typeof saveCategorySchema>;
export type SaveProductInput = z.infer<typeof saveProductSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

type DbTx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const directCode = (err as { code?: unknown }).code;
  if (directCode === "23505") {
    return true;
  }
  const cause = (err as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    return (cause as { code?: unknown }).code === "23505";
  }
  return false;
}

function makeProductSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomUUID().slice(0, 6);
  if (!base) {
    return `product-${suffix}`;
  }
  return `${base}-${suffix}`;
}

function toAdminProduct(
  row: typeof products.$inferSelect,
  variantRows: (typeof variants.$inferSelect)[],
): AdminProductDto {
  let status: "draft" | "published" | "archived" = "draft";
  if (row.status === "published") {
    status = "published";
  } else if (row.status === "archived") {
    status = "archived";
  }

  const mappedVariants: AdminVariantDto[] = [];
  for (const v of variantRows) {
    const item: AdminVariantDto = {
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      stock: v.onHand,
    };
    if (v.priceCents !== null) {
      item.price = v.priceCents;
    }
    mappedVariants.push(item);
  }

  const dto: AdminProductDto = {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.categoryId,
    price: row.priceCents,
    image: row.image,
    alt: row.alt,
    colors: row.colors,
    new: row.newRank,
    description: row.description,
    details: row.details,
    status,
    variants: mappedVariants,
  };

  if (row.sizes && row.sizes.length > 0) {
    dto.sizes = row.sizes;
  }
  if (row.badge) {
    dto.badge = row.badge;
  }
  return dto;
}

/** Write an immutable audit entry inside the caller's active transaction. */
export async function writeAudit(
  tx: DbTx,
  actor: SessionUser,
  action: string,
  detail: string,
): Promise<void> {
  await tx.insert(auditLog).values({
    actorUserId: actor.id,
    actorName: actor.name,
    action,
    detail,
  });
}

export async function listAdminCategories(db: Db): Promise<AdminCategoryDto[]> {
  const rows = await db.select().from(categories).orderBy(asc(categories.id));
  const result: AdminCategoryDto[] = [];
  for (const row of rows) {
    result.push({
      id: row.id,
      label: row.label,
      short: row.short,
      sub: row.sub,
      icon: row.icon,
    });
  }
  return result;
}

export async function upsertCategory(
  db: Db,
  actor: SessionUser,
  input: SaveCategoryInput,
): Promise<AdminCategoryDto> {
  const iconValue = input.icon || "box";

  return await db.transaction(async (tx) => {
    await tx
      .insert(categories)
      .values({
        id: input.id,
        label: input.label,
        short: input.short,
        sub: input.sub,
        icon: iconValue,
      })
      .onConflictDoUpdate({
        target: categories.id,
        set: {
          label: input.label,
          short: input.short,
          sub: input.sub,
          icon: iconValue,
        },
      });

    await writeAudit(tx, actor, "Save category", `${input.id} (${input.label})`);

    return {
      id: input.id,
      label: input.label,
      short: input.short,
      sub: input.sub,
      icon: iconValue,
    };
  });
}

export async function listAdminProducts(db: Db): Promise<AdminProductDto[]> {
  const productRows = await db
    .select()
    .from(products)
    .orderBy(desc(products.updatedAt), asc(products.id));

  if (productRows.length === 0) {
    return [];
  }

  const productIds: string[] = [];
  for (const p of productRows) {
    productIds.push(p.id);
  }

  const variantRows = await db
    .select()
    .from(variants)
    .where(inArray(variants.productId, productIds))
    .orderBy(asc(variants.id));

  const variantsByProduct = new Map<string, (typeof variants.$inferSelect)[]>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId);
    if (list) {
      list.push(v);
    } else {
      variantsByProduct.set(v.productId, [v]);
    }
  }

  const result: AdminProductDto[] = [];
  for (const p of productRows) {
    result.push(toAdminProduct(p, variantsByProduct.get(p.id) ?? []));
  }
  return result;
}

export async function saveProduct(
  db: Db,
  actor: SessionUser,
  input: SaveProductInput,
): Promise<AdminProductDto> {
  if (input.image && !ALLOWED_IMAGE_KEYS.has(input.image)) {
    throw new AppError(
      400,
      "VALIDATION",
      "Choose a valid image from the asset library.",
      { image: ["Choose one of the existing store asset keys."] },
    );
  }

  if (input.status === "published") {
    if (!input.description.trim() || !input.image.trim()) {
      throw new AppError(
        400,
        "VALIDATION",
        "Add an image and description before publishing.",
      );
    }
  }

  const seenSkus = new Set<string>();
  const normalizedVariants: {
    id: string;
    sku: string;
    color: string;
    size: string;
    stock: number;
    price: number | null;
  }[] = [];

  for (const v of input.variants) {
    const upperSku = v.sku.toUpperCase();
    if (seenSkus.has(upperSku)) {
      throw new AppError(409, "CONFLICT", "Each SKU must be unique.");
    }
    seenSkus.add(upperSku);

    normalizedVariants.push({
      id: v.id || `variant-${randomUUID()}`,
      sku: upperSku,
      color: v.color,
      size: v.size,
      stock: v.stock,
      price: v.price ?? null,
    });
  }

  const colors: [string, string][] =
    input.colors.length > 0 ? input.colors : [["Natural", "#dedbd0"]];
  const sizesValue =
    input.sizes && input.sizes.length > 0 ? input.sizes : null;
  const badgeValue = input.badge ? input.badge : null;

  try {
    return await db.transaction(async (tx) => {
      const catRows = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, input.category))
        .limit(1);

      if (catRows.length === 0) {
        throw new AppError(400, "VALIDATION", "Selected department does not exist.", {
          category: ["Choose a valid department."],
        });
      }

      const productId = input.id || makeProductSlug(input.name);
      const existingRows = await tx
        .select({ id: products.id, newRank: products.newRank })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      const isUpdate = existingRows.length > 0;
      const now = new Date();

      if (isUpdate) {
        await tx
          .update(products)
          .set({
            name: input.name,
            brand: input.brand,
            categoryId: input.category,
            priceCents: input.price,
            image: input.image,
            alt: input.alt,
            colors,
            sizes: sizesValue,
            badge: badgeValue,
            description: input.description,
            details: input.details,
            status: input.status,
            updatedAt: now,
          })
          .where(eq(products.id, productId));

        const keptVariantIds: string[] = [];
        for (const v of normalizedVariants) {
          keptVariantIds.push(v.id);
          await tx
            .insert(variants)
            .values({
              id: v.id,
              productId,
              sku: v.sku,
              color: v.color,
              size: v.size,
              onHand: v.stock,
              priceCents: v.price,
            })
            .onConflictDoUpdate({
              target: variants.id,
              set: {
                sku: v.sku,
                color: v.color,
                size: v.size,
                onHand: v.stock,
                priceCents: v.price,
              },
            });
        }

        await tx
          .delete(variants)
          .where(
            and(
              eq(variants.productId, productId),
              notInArray(variants.id, keptVariantIds),
            ),
          );
      } else {
        const maxRows = await tx
          .select({ maxRank: sql<number>`coalesce(max(${products.newRank}), 0)::int` })
          .from(products);
        const nextRank = (maxRows[0]?.maxRank ?? 0) + 1;

        await tx.insert(products).values({
          id: productId,
          name: input.name,
          brand: input.brand,
          categoryId: input.category,
          priceCents: input.price,
          image: input.image,
          alt: input.alt,
          colors,
          sizes: sizesValue,
          badge: badgeValue,
          newRank: nextRank,
          description: input.description,
          details: input.details,
          status: input.status,
          updatedAt: now,
        });

        for (const v of normalizedVariants) {
          await tx.insert(variants).values({
            id: v.id,
            productId,
            sku: v.sku,
            color: v.color,
            size: v.size,
            onHand: v.stock,
            priceCents: v.price,
          });
        }
      }

      const actionLabel = isUpdate ? "Update product" : "Create product";
      await writeAudit(tx, actor, actionLabel, `${productId} (${input.status})`);

      const savedProductRows = await tx
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);
      const savedVariants = await tx
        .select()
        .from(variants)
        .where(eq(variants.productId, productId))
        .orderBy(asc(variants.id));

      return toAdminProduct(savedProductRows[0], savedVariants);
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError(409, "CONFLICT", "Each SKU must be unique.");
    }
    throw err;
  }
}

export async function adjustVariantStock(
  db: Db,
  actor: SessionUser,
  variantId: string,
  input: AdjustStockInput,
): Promise<{
  variantId: string;
  productId: string;
  sku: string;
  stock: number;
}> {
  return await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(variants)
      .where(eq(variants.id, variantId))
      .for("update")
      .limit(1);

    const variant = rows[0];
    if (!variant) {
      throw new AppError(404, "NOT_FOUND", "Variant not found.");
    }

    const nextOnHand = variant.onHand + input.delta;
    if (nextOnHand < 0) {
      throw new AppError(
        400,
        "VALIDATION",
        "Stock cannot be negative.",
        { delta: ["Adjustment would reduce stock below zero."] },
      );
    }

    await tx
      .update(variants)
      .set({ onHand: nextOnHand })
      .where(eq(variants.id, variant.id));

    const deltaLabel =
      input.delta > 0 ? `+${input.delta}` : String(input.delta);
    await writeAudit(
      tx,
      actor,
      "Adjust stock",
      `${variant.sku} (${deltaLabel}: ${input.reason})`,
    );

    return {
      variantId: variant.id,
      productId: variant.productId,
      sku: variant.sku,
      stock: nextOnHand,
    };
  });
}

export async function listAuditLog(
  db: Db,
  limit = 100,
): Promise<AuditEntryDto[]> {
  const rows = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);

  const result: AuditEntryDto[] = [];
  for (const row of rows) {
    result.push({
      id: row.id,
      date: row.createdAt.toISOString(),
      actor: row.actorName,
      action: row.action,
      detail: row.detail,
    });
  }
  return result;
}
