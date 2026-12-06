import type { Address, AuditEntry, Category, Order, Product } from "../types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

/** Shared fetch wrapper sending same-origin cookies and throwing typed ApiErrors. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
  });

  const data = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fieldErrors?: Record<string, string[]> } }
    | null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error?.code ?? "INTERNAL",
      data?.error?.message ?? `Request failed (${res.status}).`,
      data?.error?.fieldErrors,
    );
  }

  return data as T;
}

export interface ProductListParams {
  q?: string;
  category?: string;
  price?: string;
  size?: string;
  stock?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface ProductListResponse {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  categoryCounts: Record<string, number>;
  availableSizes: string[];
}

export function fetchCategories() {
  return apiFetch<{ items: Category[] }>("/api/categories");
}

export function fetchProducts(params: ProductListParams = {}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.category && params.category !== "All") {
    sp.set("category", params.category);
  }
  if (params.price && params.price !== "all") sp.set("price", params.price);
  if (params.size) sp.set("size", params.size);
  if (params.stock === "available") sp.set("stock", "available");
  if (params.sort && params.sort !== "featured") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));
  const qs = sp.toString();
  return apiFetch<ProductListResponse>(`/api/products${qs ? `?${qs}` : ""}`);
}

export function fetchProduct(slug: string) {
  return apiFetch<{ product: Product }>(
    `/api/products/${encodeURIComponent(slug)}`,
  );
}

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  role: "customer" | "admin";
}

export function fetchMe() {
  return apiFetch<{ user: AuthUser | null }>("/api/me");
}

export function registerAccount(input: {
  name: string;
  username: string;
  password: string;
}) {
  return apiFetch<{ user: AuthUser }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginAccount(input: { username: string; password: string }) {
  return apiFetch<{ user: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logoutAccount() {
  return apiFetch<{ ok: boolean }>("/api/auth/logout", {
    method: "POST",
  });
}

export function fetchAdminCategories() {
  return apiFetch<{ items: Category[] }>("/api/admin/categories");
}

export function saveAdminCategory(category: Category) {
  return apiFetch<{ category: Category }>("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(category),
  });
}

export function fetchAdminProducts() {
  return apiFetch<{ items: Product[] }>("/api/admin/products");
}

export function createAdminProduct(product: Product) {
  return apiFetch<{ product: Product }>("/api/admin/products", {
    method: "POST",
    body: JSON.stringify(product),
  });
}

export function updateAdminProduct(product: Product) {
  return apiFetch<{ product: Product }>(
    `/api/admin/products/${encodeURIComponent(product.id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(product),
    },
  );
}

export function adjustAdminVariantStock(
  variantId: string,
  input: { delta: number; reason: string },
) {
  return apiFetch<{
    variant: {
      variantId: string;
      productId: string;
      sku: string;
      stock: number;
    };
  }>(`/api/admin/variants/${encodeURIComponent(variantId)}/stock-adjustments`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminAudit() {
  return apiFetch<{ items: AuditEntry[] }>("/api/admin/audit");
}

export interface CheckoutQuoteLine {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  variant: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  available: number;
}

export interface CheckoutQuote {
  items: CheckoutQuoteLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export function fetchCheckoutQuote(
  items: { variantId: string; qty: number }[],
) {
  return apiFetch<{ quote: CheckoutQuote }>("/api/checkout/quote", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export function createApiOrder(
  idempotencyKey: string,
  input: {
    items: { variantId: string; qty: number }[];
    address: Omit<Address, "id" | "isDefault">;
    email?: string;
    expectedTotal: number;
  },
) {
  return apiFetch<{ order: Order }>("/api/orders", {
    method: "POST",
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(input),
  });
}

export function fetchOrders() {
  return apiFetch<{ items: Order[] }>("/api/orders");
}

export function fetchOrder(id: string) {
  return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}`);
}

export interface PaymentSession {
  id: string;
  orderId: string;
  provider: string;
  providerSessionId: string;
  status: string;
  amountCents: number;
  currency: string;
  checkoutUrl: string;
}

export function startApiPaymentSession(orderId: string) {
  return apiFetch<{ session: PaymentSession }>(
    `/api/orders/${encodeURIComponent(orderId)}/payment-session`,
    { method: "POST" },
  );
}

export function cancelApiOrder(orderId: string) {
  return apiFetch<{ order: Order }>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    { method: "POST" },
  );
}

export function fetchAdminOrders() {
  return apiFetch<{ items: Order[] }>("/api/admin/orders");
}

export function packAdminOrder(orderId: string) {
  return apiFetch<{ order: Order }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/pack`,
    { method: "POST" },
  );
}

export function shipAdminOrder(orderId: string, tracking: string) {
  return apiFetch<{ order: Order }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/ship`,
    {
      method: "POST",
      body: JSON.stringify({ tracking }),
    },
  );
}

export function deliverAdminOrder(orderId: string) {
  return apiFetch<{ order: Order }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/deliver`,
    { method: "POST" },
  );
}

export function refundAdminOrder(orderId: string) {
  return apiFetch<{ order: Order }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refund`,
    { method: "POST" },
  );
}

export function reconcileAdminOrder(orderId: string) {
  return apiFetch<{ order: Order }>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/reconcile`,
    { method: "POST" },
  );
}
