export const DATA_MODE =
  import.meta.env.VITE_DATA_MODE === "api" ? "api" : "demo";

export const isApiMode = DATA_MODE === "api";
