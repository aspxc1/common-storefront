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
  id: string;
  label: string;
  name: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}
export interface User {
  name: string;
  username?: string;
  email: string;
  verified: boolean;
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
  discount: number;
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
export interface ReturnRequest {
  id: string;
  orderId: string;
  reason: string;
  notes: string;
  status: "requested" | "approved" | "declined" | "received" | "refunded";
  itemIds: string[];
  quantities?: Record<string, number>;
  restock?: boolean;
  condition?: "resaleable" | "damaged";
  note?: string;
}
export interface Review {
  id: string;
  productId: string;
  rating: number;
  title: string;
  body: string;
  status: "pending" | "published" | "hidden";
}
export interface Promotion {
  id: string;
  code: string;
  percent: number;
  active: boolean;
}
export interface AuditEntry {
  id: string;
  date: string;
  actor: string;
  action: string;
  detail: string;
}
export interface Mail {
  id: string;
  recipient: string;
  subject: string;
  status: "sent" | "failed" | "queued";
  attempts: number;
}
export interface Collection {
  id: string;
  title: string;
  productIds: string[];
  active: boolean;
}
export interface CommerceState {
  products: Product[];
  categories: Category[];
  bag: BagLine[];
  saved: string[];
  role: "guest" | "customer" | "admin";
  user: User;
  addresses: Address[];
  orders: Order[];
  returns: ReturnRequest[];
  reviews: Review[];
  promotions: Promotion[];
  audit: AuditEntry[];
  mail: Mail[];
  collections: Collection[];
}
export type Command =
  | {
      type: "signIn";
      role: "customer" | "admin";
      name?: string;
      email?: string;
    }
  | { type: "signOut" }
  | { type: "saveProfile"; name: string; email: string }
  | { type: "verifyEmail" }
  | { type: "closeAccount" }
  | { type: "saveAddress"; address: Address }
  | { type: "removeAddress"; id: string }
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
  | { type: "bagMerge"; strategy: "merge" | "keep" }
  | {
      type: "createOrder";
      id: string;
      address: Address;
      email: string;
      promotion?: string;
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
  | {
      type: "refundOrder";
      id: string;
      amount: number;
      outcome?: "succeeded" | "failed";
    }
  | { type: "reconcileOrder"; id: string }
  | { type: "requestCancellation"; id: string; reason: string }
  | { type: "resolveCancellation"; id: string; approve: boolean }
  | { type: "requestReturn"; request: ReturnRequest }
  | {
      type: "updateReturn";
      id: string;
      status: ReturnRequest["status"];
      restock?: boolean;
      condition?: "resaleable" | "damaged";
      note?: string;
    }
  | { type: "saveReview"; review: Review }
  | { type: "removeReview"; id: string }
  | { type: "savePromotion"; promotion: Promotion }
  | { type: "saveCollection"; collection: Collection }
  | { type: "retryMail"; id: string }
  | { type: "reorder"; id: string }
  | { type: "resetDemo" };
