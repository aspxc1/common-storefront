import { Router, type Request } from "express";
import type { Db } from "../../db/index.ts";
import { AppError } from "../../errors.ts";
import { requireAdmin } from "../../middleware/auth.ts";
import type { SessionUser } from "../auth/session.ts";
import {
  adjustStockSchema,
  adjustVariantStock,
  listAdminCategories,
  listAdminProducts,
  listAuditLog,
  saveCategorySchema,
  saveProduct,
  saveProductSchema,
  upsertCategory,
} from "./admin-catalogue.service.ts";

function readActor(req: Request): SessionUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }
  return req.user;
}

function readParamId(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  if (typeof value === "string") {
    return value;
  }
  return "";
}

/** Protected admin routes for managing categories, products, variant stock, and audit entries. */
export function createAdminCatalogueRouter(db: Db): Router {
  const router = Router();

  router.use("/admin", requireAdmin);

  router.get("/admin/categories", async (_req, res) => {
    const items = await listAdminCategories(db);
    res.status(200).json({ items });
  });

  router.post("/admin/categories", async (req, res) => {
    const actor = readActor(req);
    const input = saveCategorySchema.parse(req.body);
    const category = await upsertCategory(db, actor, input);
    res.status(200).json({ category });
  });

  router.get("/admin/products", async (_req, res) => {
    const items = await listAdminProducts(db);
    res.status(200).json({ items });
  });

  router.post("/admin/products", async (req, res) => {
    const actor = readActor(req);
    const input = saveProductSchema.parse(req.body);
    const product = await saveProduct(db, actor, input);
    res.status(201).json({ product });
  });

  router.patch("/admin/products/:id", async (req, res) => {
    const actor = readActor(req);
    const productId = readParamId(req.params.id);
    let rawBody: Record<string, unknown> = {};
    if (req.body && typeof req.body === "object") {
      rawBody = req.body as Record<string, unknown>;
    }
    const input = saveProductSchema.parse({ ...rawBody, id: productId });
    const product = await saveProduct(db, actor, input);
    res.status(200).json({ product });
  });

  router.post("/admin/variants/:id/stock-adjustments", async (req, res) => {
    const actor = readActor(req);
    const variantId = readParamId(req.params.id);
    const input = adjustStockSchema.parse(req.body);
    const variant = await adjustVariantStock(db, actor, variantId, input);
    res.status(200).json({ variant });
  });

  router.get("/admin/audit", async (_req, res) => {
    const items = await listAuditLog(db);
    res.status(200).json({ items });
  });

  return router;
}
