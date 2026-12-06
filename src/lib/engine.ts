import type { CommerceState, Command, Order } from "../types";
import { createInitialState } from "../data/seed";
export function quote(s: CommerceState, code = "") {
  const subtotal = s.bag.reduce((sum, l) => {
    const p = s.products.find((p) => p.id === l.productId);
    return (
      sum +
      (p?.variants.find((v) => v.id === l.variantId)?.price ?? p?.price ?? 0) *
        l.qty
    );
  }, 0);
  const promo = code
    ? s.promotions.find((p) => p.active && p.code === code.toUpperCase())
    : undefined;
  if (code && !promo)
    throw new Error(
      "This code is not available. Check it or continue without a code.",
    );
  const discount = Math.round((subtotal * (promo?.percent || 0)) / 100);
  const shipping = subtotal === 0 || subtotal >= 10000 ? 0 : 500;
  return {
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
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
        ...s.user,
        name: c.name || s.user.name,
        email: c.email || s.user.email,
        verified:
          (!c.email || c.email.toLowerCase() === s.user.email.toLowerCase()) &&
          s.user.verified,
      };
      break;
    case "signOut":
      s.role = "guest";
      s.bag = [];
      break;
    case "saveProfile":
      s.user = {
        ...s.user,
        name: c.name,
        email: c.email,
        verified: c.email === s.user.email && s.user.verified,
      };
      break;
    case "verifyEmail":
      s.user.verified = true;
      break;
    case "closeAccount":
      s.role = "guest";
      s.user = { name: "Guest", email: "", verified: false };
      s.addresses = [];
      s.saved = [];
      s.bag = [];
      break;
    case "saveAddress":
      if (c.address.isDefault)
        s.addresses.forEach((a) => (a.isDefault = false));
      s.addresses = [
        ...s.addresses.filter((a) => a.id !== c.address.id),
        c.address,
      ];
      break;
    case "removeAddress":
      s.addresses = s.addresses.filter((a) => a.id !== c.id);
      if (s.addresses.length && !s.addresses.some((a) => a.isDefault))
        s.addresses[0].isDefault = true;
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
    case "bagMerge":
      if (c.strategy === "merge") {
        const p = s.products.find(
          (p) =>
            p.status === "published" && p.variants.some((v) => v.stock > 0),
        );
        if (p && !s.bag.some((l) => l.productId === p.id))
          add(p.id, p.variants[0].id, 1);
      }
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
      const totals = quote(s, c.promotion);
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
      if (
        o.payment !== "paid" ||
        !Number.isSafeInteger(c.amount) ||
        c.amount < 1 ||
        c.amount > o.total - o.refunded
      )
        throw new Error(
          "Refund amount must not exceed the remaining paid amount.",
        );
      o.refundStatus = c.outcome === "failed" ? "failed" : "succeeded";
      if (c.outcome !== "failed") {
        o.refunded += c.amount;
        if (o.refunded === o.total) {
          if (!["shipped", "delivered"].includes(o.status)) {
            for (const l of o.items) {
              const v = s.products
                .find((p) => p.id === l.productId)
                ?.variants.find((v) => v.id === l.variantId);
              if (v) v.stock += l.qty;
            }
          }
          o.payment = "refunded";
          o.status = "refunded";
        } else o.refundStatus = "none";
      }
      break;
    }
    case "reconcileOrder": {
      const o = order(c.id);
      if (o.payment === "pending") {
        if (o.reservationEnds !== undefined && now > o.reservationEnds) {
          release(o);
          o.payment = "failed";
          o.status = "cancelled";
          o.timeline.push({
            title: "Expired payment requires a new checkout",
            date: new Date(now).toLocaleDateString("en-US"),
          });
          break;
        }
        o.payment = "paid";
        o.status = "paid";
        for (const l of o.bagSnapshot || []) {
          const existing = s.bag.find((b) => b.id === l.id);
          if (existing) existing.qty -= l.qty;
        }
        s.bag = s.bag.filter((l) => l.qty > 0);
        delete o.bagSnapshot;
      } else if (o.refundStatus === "failed") {
        o.refundStatus = "pending";
      }
      break;
    }
    case "requestCancellation": {
      const o = order(c.id);
      if (!["paid", "packing"].includes(o.status) || o.refundStatus !== "none")
        throw new Error(
          "This order cannot start another cancellation. Check its status.",
        );
      o.refundStatus = "pending";
      o.timeline.push({
        title: "Cancellation requested: " + c.reason,
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "resolveCancellation": {
      const o = order(c.id);
      if (o.refundStatus !== "pending")
        throw new Error("No cancellation is awaiting a decision.");
      o.refundStatus = c.approve ? "pending" : "none";
      o.timeline.push({
        title: c.approve
          ? "Cancellation approved — refund needed"
          : "Cancellation declined",
        date: new Date(now).toLocaleDateString("en-US"),
      });
      break;
    }
    case "requestReturn": {
      const o = order(c.request.orderId);
      const r = c.request;
      if (o.status !== "delivered" || !r.itemIds.length || !r.reason.trim())
        throw new Error("Select delivered items and a return reason.");
      if (s.returns.some((x) => x.orderId === o.id && x.status !== "declined"))
        throw new Error("A return is already in progress for this order.");
      for (const id of r.itemIds) {
        const l = o.items.find((l) => l.id === id);
        const qty = r.quantities?.[id] ?? l?.qty ?? 0;
        if (!l || !Number.isInteger(qty) || qty < 1 || qty > l.qty)
          throw new Error("Return quantities must match the delivered items.");
      }
      s.returns.unshift({ ...r, status: "requested" });
      break;
    }
    case "updateReturn": {
      const r = s.returns.find((r) => r.id === c.id);
      if (!r) throw new Error("Return not found.");
      const allowed: Record<string, string[]> = {
        requested: ["approved", "declined"],
        approved: ["received"],
        received: ["refunded"],
      };
      if (!allowed[r.status]?.includes(c.status))
        throw new Error(
          "Follow the return decision and receipt steps in order.",
        );
      const o = order(r.orderId);
      const lines = o.items.filter((l) => r.itemIds.includes(l.id));
      if (c.status === "received") {
        if (!c.condition)
          throw new Error("Record the inspected condition before receipt.");
        if (c.restock && c.condition !== "resaleable")
          throw new Error("Damaged goods cannot be restocked.");
        r.condition = c.condition;
        r.restock = Boolean(c.restock);
        if (c.restock)
          for (const l of lines) {
            const v = s.products
              .find((p) => p.id === l.productId)
              ?.variants.find((v) => v.id === l.variantId);
            if (v) v.stock += r.quantities?.[l.id] ?? l.qty;
          }
      }
      if (c.note) r.note = c.note;
      if (c.status === "refunded") {
        const gross = lines.reduce(
          (t, l) => t + l.price * (r.quantities?.[l.id] ?? l.qty),
          0,
        );
        const amount = Math.round(
          (gross * (o.subtotal - o.discount)) / o.subtotal,
        );
        if (amount > o.total - o.refunded)
          throw new Error("Return refund exceeds the remaining paid amount.");
        o.refunded += amount;
        o.refundStatus = "succeeded";
        if (o.refunded === o.total) {
          o.status = "refunded";
          o.payment = "refunded";
        }
      }
      r.status = c.status;
      break;
    }
    case "removeReview":
      s.reviews = s.reviews.filter((r) => r.id !== c.id);
      break;
    case "saveReview":
      if (c.review.rating < 1 || c.review.rating > 5 || !c.review.body.trim())
        throw new Error("Add a rating and your review.");
      s.reviews = [...s.reviews.filter((r) => r.id !== c.review.id), c.review];
      break;
    case "savePromotion":
      if (!Number.isInteger(c.promotion.percent))
        throw new Error("Use a whole integer percentage.");
      if (
        s.promotions.some(
          (p) =>
            p.id !== c.promotion.id &&
            p.code.toUpperCase() === c.promotion.code.trim().toUpperCase(),
        )
      )
        throw new Error("Promotion codes must be unique.");
      if (
        !c.promotion.code.trim() ||
        c.promotion.percent < 1 ||
        c.promotion.percent > 90
      )
        throw new Error("Use a code and a discount between 1% and 90%.");
      s.promotions = [
        ...s.promotions.filter((p) => p.id !== c.promotion.id),
        { ...c.promotion, code: c.promotion.code.trim().toUpperCase() },
      ];
      break;
    case "saveCollection":
      if (!c.collection.title.trim() || !c.collection.productIds.length)
        throw new Error("Add a collection title and at least one product.");
      if (
        c.collection.active &&
        c.collection.productIds.some(
          (id) =>
            !s.products.some((p) => p.id === id && p.status === "published"),
        )
      )
        throw new Error(
          "Publish the selected products before activating this collection.",
        );
      s.collections = [
        ...s.collections.filter((x) => x.id !== c.collection.id),
        c.collection,
      ];
      break;
    case "retryMail": {
      const m = s.mail.find((m) => m.id === c.id);
      if (!m || m.status !== "failed")
        throw new Error("Only failed deliveries can be retried.");
      if (m) {
        m.attempts++;
        m.status = "sent";
      }
      break;
    }
    case "reorder": {
      const o = order(c.id);
      for (const l of o.items) add(l.productId, l.variantId, l.qty);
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
