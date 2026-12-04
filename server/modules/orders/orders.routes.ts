import { Router } from "express";
import type { Db } from "../../db/index.js";
import { readActor, readParamId } from "../../http.js";
import { requireUser } from "../../middleware/auth.js";
import {
  createOrder,
  createOrderSchema,
  getUserOrder,
  listUserOrders,
  quoteCheckout,
  quoteCheckoutSchema,
} from "./orders.service.js";

/** Authenticated checkout quote and order routes. */
export function createOrdersRouter(db: Db): Router {
  const router = Router();

  router.post("/checkout/quote", requireUser, async (req, res) => {
    const input = quoteCheckoutSchema.parse(req.body);
    const quote = await quoteCheckout(db, input);
    res.status(200).json({ quote });
  });

  router.post("/orders", requireUser, async (req, res) => {
    const actor = readActor(req);
    const idempotencyKey = req.header("idempotency-key") ?? "";
    const input = createOrderSchema.parse(req.body);
    const result = await createOrder(db, actor, idempotencyKey, input);
    const statusCode = result.replayed ? 200 : 201;
    res.status(statusCode).json({ order: result.order });
  });

  router.get("/orders", requireUser, async (req, res) => {
    const actor = readActor(req);
    const items = await listUserOrders(db, actor.id);
    res.status(200).json({ items });
  });

  router.get("/orders/:id", requireUser, async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await getUserOrder(db, actor.id, orderId);
    res.status(200).json({ order });
  });

  return router;
}
