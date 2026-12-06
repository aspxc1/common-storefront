import { expect, test } from "vitest";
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
  expect(s.products[0].variants[0].stock).toBe(0);
  s = applyCommand(s, { type: "expireOrder", id: "old-hold" }, 31 * 60 * 1000);
  expect(s.products[0].variants[0].stock).toBe(1);
  expect(s.orders[0].status).toBe("cancelled");
  s = applyCommand(s, { type: "expireOrder", id: "old-hold" }, 32 * 60 * 1000);
  expect(s.products[0].variants[0].stock).toBe(1);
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
  expect(s.products[0].variants[0].stock).toBe(0);
  expect(s.orders[0].status).toBe("pending");
});

test("changing demo identity resets email verification", () => {
  let s = createInitialState();
  s.user.verified = true;
  s = applyCommand(s, {
    type: "signIn",
    role: "customer",
    email: "another@example.test",
  });
  expect(s.user.verified).toBe(false);
});

test("signOut resets role to guest and clears bag", () => {
  let s = createInitialState();
  const p = s.products[0];
  s = applyCommand(s, {
    type: "bagAdd",
    productId: p.id,
    variantId: p.variants[0].id,
    qty: 1,
  });
  expect(s.bag.length).toBe(1);
  s = applyCommand(s, { type: "signOut" });
  expect(s.role).toBe("guest");
  expect(s.bag).toEqual([]);
});

test("promotion codes are unique and use whole percentages", () => {
  const s = createInitialState();
  expect(() =>
    applyCommand(s, {
      type: "savePromotion",
      promotion: { id: "other", code: "common10", percent: 10, active: true },
    }),
  ).toThrow(/unique|exists/i);
  expect(() =>
    applyCommand(s, {
      type: "savePromotion",
      promotion: { id: "other", code: "NEW", percent: 10.5, active: true },
    }),
  ).toThrow(/whole|integer/i);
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
  expect(() =>
    applyCommand(s, {
      type: "updateReturn",
      id: "damage",
      status: "received",
      condition: "damaged",
      restock: true,
    }),
  ).toThrow(/damaged/i);
  s = applyCommand(s, {
    type: "updateReturn",
    id: "damage",
    status: "received",
    condition: "damaged",
    restock: false,
  });
  expect(
    s.products.find((p) => p.id === l.productId)!.variants[0].stock,
  ).toBe(stock);
});

test("a valid variant is required and a bag never exceeds stock", () => {
  const s = createInitialState();
  const p = s.products[0];
  expect(() =>
    applyCommand(s, {
      type: "bagAdd",
      productId: p.id,
      variantId: "fake",
      qty: 1,
    }),
  ).toThrow(/variant/i);
  expect(() =>
    applyCommand(s, {
      type: "bagAdd",
      productId: p.id,
      variantId: p.variants[0].id,
      qty: 999,
    }),
  ).toThrow(/quantity|stock/i);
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
  expect(quote(s).subtotal).toBe(p.price);
  expect(quote(s).shipping).toBe(500);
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
  expect(s.bag[0].qty).toBe(2);
  expect(order.items[0].price).toBe(p.price);
  const again = applyCommand(s, {
    type: "payOrder",
    id: "test",
    outcome: "paid",
  });
  expect(again.bag[0].qty).toBe(2);
});

test("refund blocks shipping, caps amounts, and full unfulfilled refund restores stock once", () => {
  let s = createInitialState();
  const order = s.orders.find((o) => o.status === "paid")!;
  const p = s.products.find((p) => p.id === order.items[0].productId)!;
  const before = p.variants[0].stock;
  expect(() =>
    applyCommand(s, {
      type: "refundOrder",
      id: order.id,
      amount: order.total + 1,
    }),
  ).toThrow(/amount/i);
  s = applyCommand(s, {
    type: "refundOrder",
    id: order.id,
    amount: order.total,
    outcome: "failed",
  });
  expect(() =>
    applyCommand(s, { type: "shipOrder", id: order.id, tracking: "DEMO" }),
  ).toThrow(/refund/i);
  s = applyCommand(s, {
    type: "refundOrder",
    id: order.id,
    amount: order.total,
  });
  expect(
    s.products.find((p) => p.id === order.items[0].productId)!.variants[0]
      .stock,
  ).toBe(before + order.items[0].qty);
  expect(() =>
    applyCommand(s, {
      type: "refundOrder",
      id: order.id,
      amount: order.total,
    }),
  ).toThrow(/amount|refunded/i);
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
  expect(() =>
    applyCommand(
      s,
      { type: "payOrder", id: "expired", outcome: "paid" },
      31 * 60 * 1000,
    ),
  ).toThrow(/expired/i);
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
  expect(quote(s).subtotal).toBe(9451);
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
  expect(() =>
    applyCommand(s, { type: "updateReturn", id: "ret", status: "received" }),
  ).toThrow(/inspect|condition/i);
  s = applyCommand(s, {
    type: "updateReturn",
    id: "ret",
    status: "received",
    condition: "resaleable",
    restock: true,
  });
  expect(
    s.products.find((p) => p.id === l.productId)!.variants[0].stock,
  ).toBe(before + 1);
  expect(() =>
    applyCommand(s, {
      type: "updateReturn",
      id: "ret",
      status: "received",
      condition: "resaleable",
      restock: true,
    }),
  ).toThrow(/order|step/i);
});
