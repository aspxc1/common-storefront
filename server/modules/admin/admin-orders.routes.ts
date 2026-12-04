import { Router } from "express";
import type { Db } from "../../db/index.ts";
import { readActor, readParamId } from "../../http.ts";
import { requireAdmin } from "../../middleware/auth.ts";
import type { PaymentProvider } from "../payments/provider.ts";
import {
  deliverOrder,
  getAdminOrder,
  listAdminOrders,
  packOrder,
  reconcileOrder,
  refundUnshippedOrder,
  shipOrder,
  shipOrderSchema,
} from "./admin-orders.service.ts";

/** Protected admin routes for order queue inspection, fulfillment transitions, refunds, and reconciliation. */
export function createAdminOrdersRouter(
  db: Db,
  provider: PaymentProvider,
): Router {
  const router = Router();

  router.use("/admin", requireAdmin);

  router.get("/admin/orders", async (_req, res) => {
    const items = await listAdminOrders(db);
    res.status(200).json({ items });
  });

  router.get("/admin/orders/:id", async (req, res) => {
    const orderId = readParamId(req.params.id);
    const order = await getAdminOrder(db, orderId);
    res.status(200).json({ order });
  });

  router.post("/admin/orders/:id/pack", async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await packOrder(db, actor, orderId);
    res.status(200).json({ order });
  });

  router.post("/admin/orders/:id/ship", async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const input = shipOrderSchema.parse(req.body);
    const order = await shipOrder(db, actor, orderId, input);
    res.status(200).json({ order });
  });

  router.post("/admin/orders/:id/deliver", async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await deliverOrder(db, actor, orderId);
    res.status(200).json({ order });
  });

  router.post("/admin/orders/:id/refund", async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await refundUnshippedOrder(db, provider, actor, orderId);
    res.status(200).json({ order });
  });

  router.post("/admin/orders/:id/reconcile", async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await reconcileOrder(db, provider, actor, orderId);
    res.status(200).json({ order });
  });

  return router;
}
