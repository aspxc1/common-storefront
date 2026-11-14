import { test } from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "../src/data/seed.ts";
import { applyCommand, quote } from "../src/lib/engine.ts";

test("expired final-unit reservations release once and allow a fresh checkout", () => {
  let s = createInitialState();
  const p = s.products[0];
  p.variants[0].stock = 1;
  s = applyCommand(
    s,
    { type: "bagAdd", productId: p.id, variantId: p.variants[0].id, qty: 1 },
    0,
  );
  s = applyCommand(
    s,
    {
      type: "createOrder",
      id: "old-hold",
      address: s.addresses[0],
      email: "demo@example.test",
    },
    0,
  );
  assert.equal(s.products[0].variants[0].stock, 0);
  s = applyCommand(s, { type: "expireOrder", id: "old-hold" }, 31 * 60 * 1000);
  assert.equal(s.products[0].variants[0].stock, 1);
  assert.equal(s.orders[0].status, "cancelled");
  s = applyCommand(s, { type: "expireOrder", id: "old-hold" }, 32 * 60 * 1000);
  assert.equal(s.products[0].variants[0].stock, 1);
  s = applyCommand(
    s,
    {
      type: "createOrder",
      id: "fresh-hold",
      address: s.addresses[0],
      email: "demo@example.test",
    },
    32 * 60 * 1000,
  );
  assert.equal(s.products[0].variants[0].stock, 0);
  assert.equal(s.orders[0].status, "pending");
});

test("changing demo identity resets email verification", () => {
  let s = createInitialState();
  s.user.verified = true;
  s = applyCommand(s, {
    type: "signIn",
    role: "customer",
    email: "another@example.test",
  });
  assert.equal(s.user.verified, false);
});
test("promotion codes are unique and use whole percentages", () => {
  const s = createInitialState();
  assert.throws(
    () =>
      applyCommand(s, {
        type: "savePromotion",
        promotion: { id: "other", code: "common10", percent: 10, active: true },
      }),
    /unique|exists/i,
  );
  assert.throws(
    () =>
      applyCommand(s, {
        type: "savePromotion",
        promotion: { id: "other", code: "NEW", percent: 10.5, active: true },
      }),
    /whole|integer/i,
  );
});
test("a received damaged return never restores sellable stock", () => {
  let s = createInitialState();
  const o = s.orders.find((o) => o.status === "delivered")!;
  const l = o.items[0];
  const stock = s.products.find((p) => p.id === l.productId)!.variants[0].stock;
  s = applyCommand(s, {
    type: "requestReturn",
    request: {
      id: "damage",
      orderId: o.id,
      reason: "Damaged",
      notes: "",
      status: "requested",
      itemIds: [l.id],
    },
  });
  s = applyCommand(s, {
    type: "updateReturn",
    id: "damage",
    status: "approved",
  });
  assert.throws(
    () =>
      applyCommand(s, {
        type: "updateReturn",
        id: "damage",
        status: "received",
        condition: "damaged",
        restock: true,
      }),
    /damaged/i,
  );
  s = applyCommand(s, {
    type: "updateReturn",
    id: "damage",
    status: "received",
    condition: "damaged",
    restock: false,
  });
  assert.equal(
    s.products.find((p) => p.id === l.productId)!.variants[0].stock,
    stock,
  );
});

test("a valid variant is required and a bag never exceeds stock", () => {
  const s = createInitialState();
  const p = s.products[0];
  assert.throws(
    () =>
      applyCommand(s, {
        type: "bagAdd",
        productId: p.id,
        variantId: "fake",
        qty: 1,
      }),
    /variant/i,
  );
  assert.throws(
    () =>
      applyCommand(s, {
        type: "bagAdd",
        productId: p.id,
        variantId: p.variants[0].id,
        qty: 999,
      }),
    /quantity|stock/i,
  );
});
test("a quote uses catalogue prices and preserves exact cents", () => {
  let s = createInitialState();
  const p = s.products[0];
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: p.variants[0].id,
    qty: 1,
  });
  assert.equal(quote(s).subtotal, p.price);
  assert.equal(quote(s).shipping, 500);
});
test("paid order snapshots do not change with catalogue edits and later bag additions survive", () => {
  let s = createInitialState();
  const p = s.products[0];
  const v = p.variants[0];
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: v.id,
    qty: 1,
  });
  s = applyCommand(s, {
    type: "createOrder",
    id: "test",
    address: s.addresses[0],
    email: "demo@example.test",
  });
  const order = s.orders.find((o) => o.id === "test")!;
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: v.id,
    qty: 2,
  });
  s = applyCommand(s, { type: "payOrder", id: "test", outcome: "paid" });
  assert.equal(s.bag[0].qty, 2);
  assert.equal(order.items[0].price, p.price);
  const again = applyCommand(s, {
    type: "payOrder",
    id: "test",
    outcome: "paid",
  });
  assert.equal(again.bag[0].qty, 2);
});
test("refund blocks shipping, caps amounts, and full unfulfilled refund restores stock once", () => {
  let s = createInitialState();
  const order = s.orders.find((o) => o.status === "paid")!;
  const p = s.products.find((p) => p.id === order.items[0].productId)!;
  const before = p.variants[0].stock;
  assert.throws(
    () =>
      applyCommand(s, {
        type: "refundOrder",
        id: order.id,
        amount: order.total + 1,
      }),
    /amount/i,
  );
  s = applyCommand(s, {
    type: "refundOrder",
    id: order.id,
    amount: order.total,
    outcome: "failed",
  });
  assert.throws(
    () =>
      applyCommand(s, { type: "shipOrder", id: order.id, tracking: "DEMO" }),
    /refund/i,
  );
  s = applyCommand(s, {
    type: "refundOrder",
    id: order.id,
    amount: order.total,
  });
  assert.equal(
    s.products.find((p) => p.id === order.items[0].productId)!.variants[0]
      .stock,
    before + order.items[0].qty,
  );
  assert.throws(
    () =>
      applyCommand(s, {
        type: "refundOrder",
        id: order.id,
        amount: order.total,
      }),
    /amount|refunded/i,
  );
});
test("expired payment cannot confirm an unallocated order", () => {
  let s = createInitialState();
  const p = s.products[0];
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: p.variants[0].id,
    qty: 1,
  });
  s = applyCommand(
    s,
    {
      type: "createOrder",
      id: "expired",
      address: s.addresses[0],
      email: "demo@example.test",
    },
    0,
  );
  assert.throws(
    () =>
      applyCommand(
        s,
        { type: "payOrder", id: "expired", outcome: "paid" },
        31 * 60 * 1000,
      ),
    /expired/i,
  );
});
test("variant prices determine checkout totals", () => {
  let s = createInitialState();
  const p = s.products[0];
  p.variants[0].price = 9451;
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: p.variants[0].id,
    qty: 1,
  });
  assert.equal(quote(s).subtotal, 9451);
});
test("return receipt requires inspection and restocks only selected quantities", () => {
  let s = createInitialState();
  const o = s.orders.find((o) => o.status === "delivered")!;
  o.items[0].qty = 3;
  const l = o.items[0];
  const p = s.products.find((p) => p.id === l.productId)!;
  const before = p.variants[0].stock;
  s = applyCommand(s, {
    type: "requestReturn",
    request: {
      id: "ret",
      orderId: o.id,
      reason: "Changed mind",
      notes: "",
      status: "requested",
      itemIds: [l.id],
      quantities: { [l.id]: 1 },
    },
  });
  s = applyCommand(s, { type: "updateReturn", id: "ret", status: "approved" });
  assert.throws(
    () =>
      applyCommand(s, { type: "updateReturn", id: "ret", status: "received" }),
    /inspect|condition/i,
  );
  s = applyCommand(s, {
    type: "updateReturn",
    id: "ret",
    status: "received",
    condition: "resaleable",
    restock: true,
  });
  assert.equal(
    s.products.find((p) => p.id === l.productId)!.variants[0].stock,
    before + 1,
  );
  assert.throws(
    () =>
      applyCommand(s, {
        type: "updateReturn",
        id: "ret",
        status: "received",
        condition: "resaleable",
        restock: true,
      }),
    /order|step/i,
  );
});
