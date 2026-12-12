import type { CommerceState, Command, Order } from "../types";
import { createInitialState } from "../data/seed";
export function quote(s: CommerceState) {
  const subtotal = s.bag.reduce((sum, l) => {
    const p = s.products.find((p) => p.id === l.productId);
    return (
      sum +
      (p?.variants.find((v) => v.id === l.variantId)?.price ?? p?.price ?? 0) *
        l.qty
    );
  }, 0);
  const shipping = subtotal === 0 || subtotal >= 10000 ? 0 : 500;
  return {
    subtotal,
    shipping,
    total: subtotal + shipping,
  };
}
function validQuantity(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 9)
    throw new Error("Choose a quantity between 1 and 9.");
}
export function applyCommand(
  current: CommerceState,
  c: Command,
  now = Date.now(),
): CommerceState {
  if (c.type === "resetDemo") return createInitialState();
  const s = structuredClone(current);
  const order = (id: string) => {
    const o = s.orders.find((o) => o.id === id);
    if (!o) throw new Error("Order not found.");
    return o;
  };
  const release = (o: Order) => {
    if (o.payment === "paid" || !o.bagSnapshot) return;
    for (const l of o.items) {
      const v = s.products
        .find((p) => p.id === l.productId)
        ?.variants.find((v) => v.id === l.variantId);
      if (v) v.stock += l.qty;
    }
    delete o.bagSnapshot;
  };
  const add = (productId: string, variantId: string, qty: number) => {
    validQuantity(qty);
    const p = s.products.find(
      (p) => p.id === productId && p.status === "published",
    );
    const v = p?.variants.find((v) => v.id === variantId);
    if (!p || !v) throw new Error("This variant is no longer available.");
    const line = s.bag.find(
      (l) => l.productId === productId && l.variantId === variantId,
    );
    const total = (line?.qty || 0) + qty;
    validQuantity(total);
    if (v.stock < total)
      throw new Error(`Only ${v.stock} available. Update your quantity.`);
    if (line) line.qty = total;
    else s.bag.push({ id: crypto.randomUUID(), productId, variantId, qty });
  };
  switch (c.type) {
    case "signIn":
      s.role = c.role;
      s.user = {
        name: c.name || s.user.name,
        username: c.username || s.user.username,
      };
      break;
    case "signOut":
      s.role = "guest";
      s.bag = [];
      break;
    case "saveToggle":
      s.saved = s.saved.includes(c.id)
        ? s.saved.filter((id) => id !== c.id)
        : [...s.saved, c.id];
      break;
    case "bagAdd":
      add(c.productId, c.variantId, c.qty);
      break;
    case "bagQuantity": {
      validQuantity(c.qty);
      const l = s.bag.find((l) => l.id === c.id);
      if (!l) throw new Error("This selection changed. Refresh your bag.");
      const v = s.products
        .find((p) => p.id === l.productId)
        ?.variants.find((v) => v.id === l.variantId);
      if (!v || v.stock < c.qty)
        throw new Error("Not enough stock for this quantity.");
      l.qty = c.qty;
      break;
    }
    case "bagRemove":
      s.bag = s.bag.filter((l) => l.id !== c.id);
      break;
    case "saveProduct": {
      const p = c.product;
      if (!p.name.trim() || !Number.isSafeInteger(p.price) || p.price < 1)
        throw new Error("Add a product name and a valid price.");
      if (
        !p.variants.length ||
        p.variants.some(
          (v) =>
            !v.sku.trim() ||
            !Number.isSafeInteger(v.stock) ||
            v.stock < 0 ||
            (v.price !== undefined &&
              (!Number.isSafeInteger(v.price) || v.price < 1)),
        )
      )
        throw new Error(
          "Every variant needs a SKU and a nonnegative stock count.",
        );
      const skus = p.variants.map((v) => v.sku.toUpperCase());
      if (
        new Set(skus).size !== skus.length ||
        s.products.some(
          (x) =>
            x.id !== p.id &&
            x.variants.some((v) => skus.includes(v.sku.toUpperCase())),
        )
      )
        throw new Error("Each SKU must be unique.");
      if (p.status === "published" && (!p.description.trim() || !p.image))
        throw new Error("Add an image and description before publishing.");
      s.products = [...s.products.filter((x) => x.id !== p.id), p];
      break;
    }
    case "saveCategory":
      if (!c.category.label.trim()) throw new Error("Add a department name.");
      s.categories = [
        ...s.categories.filter((x) => x.id !== c.category.id),
        c.category,
      ];
      break;
    case "adjustStock": {
      const v = s.products
        .find((p) => p.id === c.productId)
        ?.variants.find((v) => v.id === c.variantId);
      if (
        !v ||
        !Number.isInteger(c.delta) ||
        v.stock + c.delta < 0 ||
        !c.reason.trim()
      )
        throw new Error(
          "Use a whole-number adjustment and explain the reason. Stock cannot be negative.",
        );
      v.stock += c.delta;
      break;
    }
    case "createOrder": {
      if (s.orders.some((o) => o.id === c.id)) break;
      if (!s.bag.length) throw new Error("Add something to your bag first.");
      if (
        !c.email.includes("@") ||
        !c.address.name.trim() ||
        !c.address.line1.trim() ||
        !c.address.city.trim()
      )
        throw new Error("Complete your contact and delivery details.");
      const totals = quote(s);
      const items = s.bag.map((l) => {
        const p = s.products.find(
          (p) => p.id === l.productId && p.status === "published",
        );
        const v = p?.variants.find((v) => v.id === l.variantId);
        if (!p || !v || v.stock < l.qty)
          throw new Error(
            "Something in your bag is unavailable. Review your selections.",
          );
        return {
          id: l.id,
          productId: p.id,
          variantId: v.id,
          name: p.name,
          image: p.image,
          variant: v.color + " / " + v.size,
          qty: l.qty,
          price: v.price ?? p.price,
        };
      });
      for (const l of items)
        s.products
          .find((p) => p.id === l.productId)!
          .variants.find((v) => v.id === l.variantId)!.stock -= l.qty;
      s.orders.unshift({
        id: c.id,
        date: new Date(now).toISOString(),
        status: "pending",
        payment: "unpaid",
        items,
        ...totals,
        address: c.address,
        email: c.email,
        tracking: "",
        refundStatus: "none",
        refunded: 0,
        timeline: [
          {
            title: "Order reserved",
            date: new Date(now).toLocaleDateString("en-US"),
          },
        ],
        reservationEnds: now + 30 * 60 * 1000,
        bagSnapshot: structuredClone(s.bag),
      });
      break;
    }
    case "expireOrder": {
      const o = order(c.id);
      if (
        !o.bagSnapshot ||
        o.payment === "paid" ||
        o.payment === "refunded" ||
        o.reservationEnds === undefined ||
        now < o.reservationEnds
      )
        return current;
      release(o);
      o.status = "cancelled";
      if (o.payment === "pending") o.payment = "failed";
      o.timeline.push({
        title: "Reservation expired",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "payOrder": {
      const o = order(c.id);
      if (o.payment === "paid" || o.payment === "refunded") break;
      if (
        o.status === "cancelled" ||
        (o.reservationEnds !== undefined && now >= o.reservationEnds)
      )
        throw new Error(
          "This reservation expired. Return to your bag for a fresh review.",
        );
      if (c.outcome === "cancelled") {
        release(o);
        o.status = "cancelled";
        break;
      }
      o.payment =
        c.outcome === "paid"
          ? "paid"
          : c.outcome === "failed"
            ? "failed"
            : "pending";
      o.status =
        c.outcome === "paid"
          ? "paid"
          : c.outcome === "pending"
            ? "processing"
            : "pending";
      if (c.outcome === "paid") {
        const snapshot = o.bagSnapshot || [];
        s.bag = s.bag.flatMap((l) => {
          const bought = snapshot.find((b) => b.id === l.id);
          if (!bought) return [l];
          return l.qty > bought.qty ? [{ ...l, qty: l.qty - bought.qty }] : [];
        });
        delete o.bagSnapshot;
        o.timeline.push({
          title: "Payment received",
          date: new Date(now).toLocaleDateString("en-US"),
        });
      }
      break;
    }
    case "cancelOrder": {
      const o = order(c.id);
      if (o.payment === "paid" || o.payment === "refunded")
        throw new Error("Request a cancellation for a paid order.");
      if (o.status !== "cancelled") release(o);
      o.status = "cancelled";
      break;
    }
    case "packOrder": {
      const o = order(c.id);
      if (o.payment !== "paid" || o.refundStatus !== "none")
        throw new Error("Resolve payment or refund before packing.");
      if (o.status !== "paid")
        throw new Error("Only a paid order can be packed.");
      o.status = "packing";
      break;
    }
    case "shipOrder": {
      const o = order(c.id);
      if (o.refundStatus !== "none")
        throw new Error("Resolve the refund before shipping.");
      if (
        o.payment !== "paid" ||
        !["paid", "packing"].includes(o.status) ||
        !c.tracking.trim()
      )
        throw new Error(
          "A paid, unshipped order and tracking reference are required.",
        );
      o.status = "shipped";
      o.tracking = c.tracking;
      o.timeline.push({
        title: "Shipped",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "deliverOrder": {
      const o = order(c.id);
      if (o.status !== "shipped") throw new Error("Ship the order first.");
      o.status = "delivered";
      o.timeline.push({
        title: "Delivered",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "refundOrder": {
      const o = order(c.id);
      if (o.payment !== "paid") {
        throw new Error("Order is not paid.");
      }
      if (!["paid", "packing"].includes(o.status)) {
        throw new Error("Only paid, unshipped orders can be refunded.");
      }
      if (o.refundStatus !== "none" && o.refundStatus !== "failed") {
        throw new Error("Order is already refunded.");
      }
      o.refundStatus = "succeeded";
      o.refunded = o.total;
      for (const l of o.items) {
        const v = s.products
          .find((p) => p.id === l.productId)
          ?.variants.find((v) => v.id === l.variantId);
        if (v) v.stock += l.qty;
      }
      o.payment = "refunded";
      o.status = "refunded";
      o.timeline.push({
        title: "Order refunded",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "reconcileOrder": {
      const o = order(c.id);
      if (o.refundStatus !== "failed") {
        throw new Error("Order is not in a failed refund state.");
      }
      o.refundStatus = "succeeded";
      o.refunded = o.total;
      if (o.payment === "paid" && !["shipped", "delivered"].includes(o.status)) {
        for (const l of o.items) {
          const v = s.products
            .find((p) => p.id === l.productId)
            ?.variants.find((v) => v.id === l.variantId);
          if (v) v.stock += l.qty;
        }
      }
      o.payment = "refunded";
      o.status = "refunded";
      o.timeline.push({
        title: "Refund reconciled",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
  }
  if (
    ![
      "saveToggle",
      "bagAdd",
      "bagQuantity",
      "bagRemove",
      "signIn",
      "signOut",
    ].includes(c.type)
  )
    s.audit.unshift({
      id: crypto.randomUUID(),
      date: new Date(now).toISOString(),
      actor: s.role === "admin" ? "Store team" : s.user.name,
      action: c.type.replace(/([A-Z])/g, " $1"),
      detail: "id" in c ? String(c.id) : "Demo operation",
    });
  return s;
}
