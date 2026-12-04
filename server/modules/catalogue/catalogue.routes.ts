import { Router } from "express";
import type { Db } from "../../db/index.js";
import {
  getPublicProductBySlug,
  listCategories,
  listPublicProducts,
  productListQuerySchema,
} from "./catalogue.service.js";

/** Public read-only storefront catalogue endpoints. */
export function createCatalogueRouter(db: Db) {
  const router = Router();

  router.get("/categories", async (_req, res) => {
    const items = await listCategories(db);
    res.json({ items });
  });

  router.get("/products", async (req, res) => {
    const query = productListQuerySchema.parse(req.query);
    const result = await listPublicProducts(db, query);
    res.json(result);
  });

  router.get("/products/:slug", async (req, res) => {
    const result = await getPublicProductBySlug(db, req.params.slug);
    res.json(result);
  });

  return router;
}
