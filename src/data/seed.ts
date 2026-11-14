import { initialProducts, departments } from "./catalog";
import type { CommerceState, Order, Address } from "../types";
export function createInitialState(): CommerceState {
  const address: Address = {
    id: "addr-1",
    label: "Home",
    name: "Avery Morgan",
    line1: "12 Example Street",
    city: "Portland",
    postalCode: "97205",
    country: "United States",
    isDefault: true,
  };
  const products = structuredClone(initialProducts);
  const order = (id: string, status: Order["status"], index: number): Order => {
    const p = products[index];
    const v = p.variants[0];
    return {
      id,
      date: "2026-11-12T10:40:00Z",
      status,
      payment: status === "pending" ? "unpaid" : "paid",
      items: [
        {
          id: id + "-line",
          productId: p.id,
          variantId: v.id,
          name: p.name,
          image: p.image,
          variant: v.color + " / " + v.size,
          qty: 1,
          price: p.price,
        },
      ],
      subtotal: p.price,
      shipping: p.price >= 10000 ? 0 : 500,
      discount: 0,
      total: p.price + (p.price >= 10000 ? 0 : 500),
      address: structuredClone(address),
      email: "avery@example.test",
      tracking: status === "delivered" ? "DEMO-846193" : "",
      refundStatus: "none",
      refunded: 0,
      timeline: [
        { title: "Order placed", date: "12 Nov 2026" },
        {
          title:
            status === "delivered"
              ? "Delivered"
              : status === "paid"
                ? "Payment received"
                : "Awaiting payment",
          date: "12 Nov 2026",
        },
      ],
    };
  };
  return {
    products,
    categories: structuredClone(departments),
    bag: [],
    saved: [],
    role: "guest",
    user: {
      name: "Avery Morgan",
      email: "avery@example.test",
      verified: false,
    },
    addresses: [address],
    orders: [
      order("CM-1048", "paid", 0),
      order("CM-1032", "delivered", 2),
      order("CM-1024", "pending", 3),
    ],
    returns: [],
    reviews: [
      {
        id: "review-1",
        productId: products[2].id,
        rating: 5,
        title: "A little light, a big difference",
        body: "Fits beautifully on the bedside table. A lovely part of the evening routine.",
        status: "published",
      },
    ],
    promotions: [
      { id: "promo-1", code: "COMMON10", percent: 10, active: true },
    ],
    audit: [
      {
        id: "audit-1",
        date: "2026-11-12T10:40:00Z",
        actor: "Store team",
        action: "Product published",
        detail: "The bedside light",
      },
    ],
    mail: [
      {
        id: "mail-1",
        recipient: "avery@example.test",
        subject: "Your Common order CM-1048",
        status: "failed",
        attempts: 2,
      },
    ],
    collections: [
      {
        id: "collection-1",
        title: "A few current favorites.",
        productIds: products.slice(0, 4).map((p) => p.id),
        active: true,
      },
    ],
  };
}
