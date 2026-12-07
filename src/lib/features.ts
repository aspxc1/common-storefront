export const DATA_MODE =
  import.meta.env.VITE_DATA_MODE === "api" ? "api" : "demo";

export const isApiMode = DATA_MODE === "api";

export type FeatureKey =
  | "catalogue"
  | "auth"
  | "adminCatalogue"
  | "addresses"
  | "cart"
  | "checkout"
  | "payments"
  | "fulfillment"
  | "returns"
  | "reviews"
  | "promotions"
  | "collections"
  | "notifications"
  | "metrics"
  | "guestCheckout";

const LIVE_IN_API_MODE: ReadonlySet<FeatureKey> = new Set<FeatureKey>([
  "catalogue",
  "auth",
  "adminCatalogue",
  "checkout",
  "payments",
  "fulfillment",
]);

/** Controls which features are visible when running against the real backend API. */
export function isLive(feature: FeatureKey): boolean {
  return !isApiMode || LIVE_IN_API_MODE.has(feature);
}
