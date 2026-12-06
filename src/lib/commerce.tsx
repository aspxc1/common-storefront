import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createInitialState } from "../data/seed";
import {
  adjustAdminVariantStock,
  cancelApiOrder,
  createAdminProduct,
  createApiOrder,
  deliverAdminOrder,
  fetchAdminAudit,
  fetchAdminCategories,
  fetchAdminOrders,
  fetchAdminProducts,
  fetchCategories,
  fetchMe,
  fetchOrder,
  fetchOrders,
  fetchProducts,
  loginAccount,
  logoutAccount,
  packAdminOrder,
  reconcileAdminOrder,
  refundAdminOrder,
  registerAccount,
  saveAdminCategory,
  shipAdminOrder,
  updateAdminProduct,
  type AuthUser,
} from "./api";
import { applyCommand } from "./engine";
import { isApiMode } from "./features";
import type {
  Address,
  BagLine,
  Command,
  CommerceState,
  Order,
} from "../types";

export type LoadStatus = "loading" | "error" | "ready";

interface Context {
  state: CommerceState;
  run: (command: Command) => Promise<void>;
  notify: (text: string) => void;
  catalogStatus: LoadStatus;
  catalogError: string;
  reloadCatalog: () => void;
  authReady: boolean;
  login: (input: { username: string; password: string }) => Promise<AuthUser>;
  register: (input: {
    name: string;
    username: string;
    password: string;
  }) => Promise<AuthUser>;
  placeOrder: (input: {
    idempotencyKey: string;
    address: Address;
    email: string;
    expectedTotal: number;
  }) => Promise<Order>;
  refreshOrder: (orderId: string) => Promise<Order | null>;
}

const Commerce = createContext<Context | null>(null);

function emptyApiState(): CommerceState {
  return {
    products: [],
    categories: [],
    bag: [],
    saved: [],
    role: "guest",
    user: { name: "Guest", username: "", email: "", verified: false },
    addresses: [],
    orders: [],
    returns: [],
    reviews: [],
    promotions: [],
    audit: [],
    mail: [],
    collections: [],
  };
}

function load() {
  const s = isApiMode ? emptyApiState() : createInitialState();
  try {
    const saved = JSON.parse(localStorage.getItem("common-ui-v2") || "null");
    if (saved) {
      s.saved = Array.isArray(saved.saved)
        ? saved.saved.filter(
            (id: unknown) =>
              typeof id === "string" &&
              (isApiMode || s.products.some((p) => p.id === id)),
          )
        : [];
      s.bag = Array.isArray(saved.bag)
        ? saved.bag.filter(
            (l: BagLine) =>
              l &&
              typeof l.id === "string" &&
              typeof l.productId === "string" &&
              typeof l.variantId === "string" &&
              Number.isInteger(l.qty) &&
              l.qty > 0 &&
              l.qty <= 9 &&
              (isApiMode ||
                s.products.some(
                  (p) =>
                    p.id === l.productId &&
                    p.variants.some((v) => v.id === l.variantId),
                )),
          )
        : [];
    }
  } catch {
    /* storage is optional */
  }
  // Explicit development fixture, linked only from the screen/state index.
  // It exercises real timer-driven UI recovery without a 30-minute wait.
  if (
    !isApiMode &&
    new URLSearchParams(window.location.search).get("fixture") === "expiry"
  ) {
    s.bag = [];
    const product = s.products[0];
    product.variants[0].stock = 1;
    let fixture = applyCommand(s, {
      type: "bagAdd",
      productId: product.id,
      variantId: product.variants[0].id,
      qty: 1,
    });
    fixture = applyCommand(fixture, {
      type: "createOrder",
      id: "CM-EXPIRY",
      address: s.addresses[0],
      email: "avery@example.test",
    });
    fixture.orders[0].reservationEnds = Date.now() + 8000;
    return fixture;
  }
  return s;
}

export function CommerceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(load);
  const current = useRef(state);
  const [notice, setNotice] = useState("");
  const [catalogStatus, setCatalogStatus] = useState<LoadStatus>(
    isApiMode ? "loading" : "ready",
  );
  const [catalogError, setCatalogError] = useState("");
  const [authReady, setAuthReady] = useState(!isApiMode);
  const [reloadTick, setReloadTick] = useState(0);

  const reloadCatalog = useCallback(() => {
    if (isApiMode) setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isApiMode) return;
    let cancelled = false;
    fetchMe()
      .then((res) => {
        if (cancelled) return;
        const authUser = res.user;
        const next: CommerceState = {
          ...current.current,
          role: authUser ? authUser.role : "guest",
          user: authUser
            ? {
                name: authUser.name,
                username: authUser.username,
                email: "",
                verified: false,
              }
            : { name: "Guest", username: "", email: "", verified: false },
        };
        current.current = next;
        setState(next);
      })
      .catch(() => {
        /* keep guest state if /api/me is unreachable */
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isApiMode || !authReady) return;
    let cancelled = false;
    setCatalogStatus("loading");
    setCatalogError("");

    const loadData =
      state.role === "admin"
        ? Promise.all([
            fetchAdminCategories(),
            fetchAdminProducts(),
            fetchAdminAudit(),
            fetchAdminOrders(),
          ]).then(([cats, prods, audit, ords]) => ({
            categories: cats.items,
            products: prods.items,
            audit: audit.items,
            orders: ords.items,
          }))
        : Promise.all([
            fetchCategories(),
            fetchProducts({ pageSize: 24 }),
            state.role !== "guest"
              ? fetchOrders()
              : Promise.resolve({ items: [] as Order[] }),
          ]).then(([cats, prods, ords]) => ({
            categories: cats.items,
            products: prods.items,
            audit: [],
            orders: ords.items,
          }));

    loadData
      .then((loaded) => {
        if (cancelled) return;
        const next: CommerceState = {
          ...current.current,
          categories: loaded.categories,
          products: loaded.products,
          audit: loaded.audit,
          orders: loaded.orders,
        };
        current.current = next;
        setState(next);
        setCatalogStatus("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCatalogStatus("error");
        setCatalogError(
          err instanceof Error
            ? err.message
            : "Could not load the store catalogue.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick, authReady, state.role]);

  // Demo counterpart of a durable server expiry job. It also runs when the
  // shopper leaves the payment route, and the reducer makes release idempotent.
  useEffect(() => {
    if (isApiMode) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      let next = current.current;
      for (const order of next.orders) {
        if (
          order.bagSnapshot &&
          order.reservationEnds !== undefined &&
          now >= order.reservationEnds &&
          order.payment !== "paid" &&
          order.payment !== "refunded"
        ) {
          next = applyCommand(next, { type: "expireOrder", id: order.id }, now);
        }
      }
      if (next !== current.current) {
        current.current = next;
        setState(next);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const notify = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? "" : n)), 5000);
  };

  const applyAuthUser = (authUser: AuthUser) => {
    const next: CommerceState = {
      ...current.current,
      role: authUser.role,
      user: {
        name: authUser.name,
        username: authUser.username,
        email: "",
        verified: false,
      },
    };
    current.current = next;
    setState(next);
  };

  const login = async (input: {
    username: string;
    password: string;
  }): Promise<AuthUser> => {
    if (!isApiMode) {
      await run({
        type: "signIn",
        role: "customer",
        email: input.username,
      });
      return {
        id: "demo-user",
        name: current.current.user.name,
        username: input.username,
        role: "customer",
      };
    }
    const res = await loginAccount(input);
    applyAuthUser(res.user);
    return res.user;
  };

  const register = async (input: {
    name: string;
    username: string;
    password: string;
  }): Promise<AuthUser> => {
    if (!isApiMode) {
      await run({
        type: "signIn",
        role: "customer",
        name: input.name,
        email: input.username,
      });
      return {
        id: "demo-user",
        name: input.name,
        username: input.username,
        role: "customer",
      };
    }
    const res = await registerAccount(input);
    applyAuthUser(res.user);
    return res.user;
  };

  const refreshAdminData = async () => {
    const [cats, prods, audit, ords] = await Promise.all([
      fetchAdminCategories(),
      fetchAdminProducts(),
      fetchAdminAudit(),
      fetchAdminOrders(),
    ]);
    const next: CommerceState = {
      ...current.current,
      categories: cats.items,
      products: prods.items,
      audit: audit.items,
      orders: ords.items,
    };
    current.current = next;
    setState(next);
  };

  const run = async (c: Command) => {
    if (isApiMode && c.type === "signOut") {
      await logoutAccount();
      const next: CommerceState = {
        ...current.current,
        role: "guest",
        user: { name: "Guest", username: "", email: "", verified: false },
        bag: [],
        audit: [],
        orders: [],
      };
      current.current = next;
      setState(next);
      try {
        localStorage.setItem(
          "common-ui-v2",
          JSON.stringify({ bag: [], saved: next.saved }),
        );
      } catch {
        /* browsing works without storage */
      }
      return;
    }

    if (isApiMode && c.type === "saveCategory") {
      await saveAdminCategory(c.category);
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "saveProduct") {
      const exists = current.current.products.some(
        (p) => p.id === c.product.id,
      );
      if (exists) {
        await updateAdminProduct(c.product);
      } else {
        await createAdminProduct(c.product);
      }
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "adjustStock") {
      await adjustAdminVariantStock(c.variantId, {
        delta: c.delta,
        reason: c.reason,
      });
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "cancelOrder") {
      const res = await cancelApiOrder(c.id);
      const next: CommerceState = {
        ...current.current,
        orders: [
          res.order,
          ...current.current.orders.filter((o) => o.id !== res.order.id),
        ],
      };
      current.current = next;
      setState(next);
      reloadCatalog();
      return;
    }

    if (isApiMode && c.type === "packOrder") {
      await packAdminOrder(c.id);
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "shipOrder") {
      await shipAdminOrder(c.id, c.tracking);
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "deliverOrder") {
      await deliverAdminOrder(c.id);
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "refundOrder") {
      await refundAdminOrder(c.id);
      await refreshAdminData();
      return;
    }

    if (isApiMode && c.type === "reconcileOrder") {
      await reconcileAdminOrder(c.id);
      await refreshAdminData();
      return;
    }

    if (!isApiMode) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
    }
    const next = applyCommand(current.current, c);
    current.current = next;
    setState(next);
    try {
      localStorage.setItem(
        "common-ui-v2",
        JSON.stringify({ bag: next.bag, saved: next.saved }),
      );
    } catch {
      /* browsing works without storage */
    }
  };

  const placeOrder = async (input: {
    idempotencyKey: string;
    address: Address;
    email: string;
    expectedTotal: number;
  }): Promise<Order> => {
    const items = current.current.bag.map((l) => ({
      variantId: l.variantId,
      qty: l.qty,
    }));
    const res = await createApiOrder(input.idempotencyKey, {
      items,
      address: {
        label: input.address.label || "Shipping",
        name: input.address.name,
        line1: input.address.line1,
        city: input.address.city,
        postalCode: input.address.postalCode,
        country: input.address.country,
      },
      email: input.email.trim() || undefined,
      expectedTotal: input.expectedTotal,
    });
    const next: CommerceState = {
      ...current.current,
      orders: [
        res.order,
        ...current.current.orders.filter((o) => o.id !== res.order.id),
      ],
      bag: [],
    };
    current.current = next;
    setState(next);
    try {
      localStorage.setItem(
        "common-ui-v2",
        JSON.stringify({ bag: [], saved: next.saved }),
      );
    } catch {
      /* browsing works without storage */
    }
    reloadCatalog();
    return res.order;
  };

  const refreshOrder = useCallback(
    async (orderId: string): Promise<Order | null> => {
      if (!isApiMode) {
        return current.current.orders.find((o) => o.id === orderId) ?? null;
      }
      try {
        const res = await fetchOrder(orderId);
        const next: CommerceState = {
          ...current.current,
          orders: [
            res.order,
            ...current.current.orders.filter((o) => o.id !== res.order.id),
          ],
        };
        current.current = next;
        setState(next);
        return res.order;
      } catch {
        return null;
      }
    },
    [],
  );

  return (
    <Commerce.Provider
      value={{
        state,
        run,
        notify,
        catalogStatus,
        catalogError,
        reloadCatalog,
        authReady,
        login,
        register,
        placeOrder,
        refreshOrder,
      }}
    >
      {children}
      <div className={`toast ${notice ? "visible" : ""}`} role="status">
        {notice}
      </div>
    </Commerce.Provider>
  );
}

export function useCommerce() {
  const c = useContext(Commerce);
  if (!c) throw new Error("CommerceProvider missing");
  return c;
}
