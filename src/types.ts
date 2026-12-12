export interface Variant {
  id: string;
  sku: string;
  color: string;
  size: string;
  stock: number;
  price?: number;
}
export interface Product {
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
  variants: Variant[];
}
export interface Category {
  id: string;
  label: string;
  short: string;
  sub: string;
  icon: string;
}
export interface BagLine {
  id: string;
  productId: string;
  variantId: string;
  qty: number;
}
export interface Address {
  label: string;
  name: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}
export interface User {
  name: string;
  username: string;
}
export interface OrderLine {
  id: string;
  productId: string;
  variantId: string;
  name: string;
  image: string;
  variant: string;
  qty: number;
  price: number;
}
export type OrderStatus =
  | "pending"
  | "processing"
  | "paid"
  | "packing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";
export interface Order {
  id: string;
  date: string;
  status: OrderStatus;
  payment: "unpaid" | "pending" | "paid" | "failed" | "refunded";
  items: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
  address: Address;
  email: string;
  tracking: string;
  refundStatus: "none" | "pending" | "failed" | "succeeded";
  refunded: number;
  timeline: { title: string; date: string }[];
  reservationEnds?: number;
  bagSnapshot?: BagLine[];
}
export interface AuditEntry {
  id: string;
  date: string;
  actor: string;
  action: string;
  detail: string;
}
export interface CommerceState {
  products: Product[];
  categories: Category[];
  bag: BagLine[];
  saved: string[];
  role: "guest" | "customer" | "admin";
  user: User;
  orders: Order[];
  audit: AuditEntry[];
}
export type Command =
  | {
      type: "signIn";
      role: "customer" | "admin";
      name?: string;
      username?: string;
    }
  | { type: "signOut" }
  | { type: "saveProduct"; product: Product }
  | { type: "saveCategory"; category: Category }
  | {
      type: "adjustStock";
      productId: string;
      variantId: string;
      delta: number;
      reason: string;
    }
  | { type: "saveToggle"; id: string }
  | { type: "bagAdd"; productId: string; variantId: string; qty: number }
  | { type: "bagQuantity"; id: string; qty: number }
  | { type: "bagRemove"; id: string }
  | {
      type: "createOrder";
      id: string;
      address: Address;
      email: string;
    }
  | {
      type: "payOrder";
      id: string;
      outcome: "paid" | "failed" | "pending" | "cancelled";
    }
  | { type: "cancelOrder"; id: string }
  | { type: "expireOrder"; id: string }
  | { type: "shipOrder"; id: string; tracking: string }
  | { type: "deliverOrder"; id: string }
  | { type: "packOrder"; id: string }
  | { type: "refundOrder"; id: string }
  | { type: "reconcileOrder"; id: string }
  | { type: "resetDemo" };
