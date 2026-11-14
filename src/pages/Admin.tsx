import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ActionForm,
  ConfirmButton,
  Field,
  Icon,
  Notice,
  PageHeading,
  ProductImage,
  StateBoundary,
  Status,
  date,
  money,
  useScenario,
} from "../components/ui";
import { useCommerce } from "../lib/commerce";
import type {
  Category,
  Collection,
  Order,
  Product,
  Promotion,
  ReturnRequest,
  Variant,
} from "../types";
import "./admin.css";

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const stock = (p: Product) => p.variants.reduce((sum, v) => sum + v.stock, 0);
const cents = (value: string) => {
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Enter a valid USD amount with up to two decimal places.");
  const n = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new Error("Enter an amount greater than zero.");
  return n;
};
const text = (data: FormData, key: string) =>
  String(data.get(key) || "").trim();
const navGroups = [
  {
    title: "Store",
    links: [
      ["", "Overview"],
      ["products", "Products"],
      ["categories", "Departments"],
      ["inventory", "Inventory"],
    ],
  },
  {
    title: "Orders & service",
    links: [
      ["orders", "Orders"],
      ["returns", "Returns"],
      ["notifications", "Email delivery"],
      ["reviews", "Reviews"],
    ],
  },
  {
    title: "Merchandising",
    links: [
      ["promotions", "Promotions"],
      ["collections", "Homepage collections"],
      ["metrics", "Store metrics"],
      ["audit", "Activity log"],
    ],
  },
];

function AsyncButton({
  children,
  onClick,
  disabled = false,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => Promise<void>;
  disabled?: boolean;
  primary?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  return (
    <div className="admin-async">
      <button
        type="button"
        className={`button ${primary ? "red" : "outline"}`}
        disabled={disabled || busy}
        aria-busy={busy}
        onClick={async () => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError("");
          try {
            await onClick();
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "The change could not be saved. Try again.",
            );
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : children}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
function AdminEmpty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-empty">
      <Icon name="box" />
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}
function FilterBar({
  query,
  onQuery,
  placeholder,
  children,
}: {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-toolbar">
      <label className="admin-search">
        <span className="sr-only">{placeholder}</span>
        <Icon name="search" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
        />
      </label>
      {children}
    </div>
  );
}
function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="admin-filter">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option value={v} key={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
function useFilters() {
  const [params, setParams] = useSearchParams();
  return {
    query: params.get("q") || "",
    filter: params.get("filter") || "all",
    set: (key: string, value: string) => {
      const next = new URLSearchParams(params);
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
      next.delete("page");
      setParams(next, { replace: true });
    },
  };
}
function usePage<T>(rows: T[], size = 12) {
  const [params, setParams] = useSearchParams();
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));
  return {
    rows: rows.slice((page - 1) * size, page * size),
    footer: (
      <div className="admin-pagination">
        <span>
          {rows.length
            ? `${(page - 1) * size + 1}–${Math.min(page * size, rows.length)} of ${rows.length}`
            : "0 records"}
        </span>
        {pages > 1 && (
          <div className="button-row">
            <button
              className="button outline"
              disabled={page === 1}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("page", String(page - 1));
                setParams(next);
              }}
            >
              Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button
              className="button outline"
              disabled={page === pages}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("page", String(page + 1));
                setParams(next);
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    ),
  };
}
function Table({
  headers,
  children,
  label,
}: {
  headers: string[];
  children: ReactNode;
  label: string;
}) {
  return (
    <div
      className="admin-table-wrap"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="admin-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <PageHeading title={title} description={description}>
      {children}
    </PageHeading>
  );
}
function ScreenBoundary({ children }: { children: ReactNode }) {
  const scenario = useScenario();
  return scenario === "empty" ? (
    <>{children}</>
  ) : (
    <StateBoundary>{children}</StateBoundary>
  );
}

export function AdminPages() {
  const { state, run } = useCommerce();
  const [menu, setMenu] = useState(false);
  if (state.role !== "admin")
    return (
      <div className="wrap admin-entry">
        <Heading
          title="Store management"
          description="A quiet place to take care of the details."
        />
        <div className="admin-entry-layout">
          <div>
            <h2>Good things, behind the scenes.</h2>
            <p>
              Manage the catalogue, prepare orders, and look after the people
              who shop with Common.
            </p>
            <Notice title="Frontend demonstration">
              Use the demo store team role to explore. Changes stay in this
              browser session. Real staff authentication and server permissions
              will be connected later.
            </Notice>
            <AsyncButton
              primary
              onClick={() => run({ type: "signIn", role: "admin" })}
            >
              Enter demo store management
              <Icon />
            </AsyncButton>
            <Link className="text-link" to="/home">
              Back to the store
              <Icon />
            </Link>
          </div>
          <div className="admin-entry-photo">
            <ProductImage
              image="lamp"
              alt="A considered object from the Common catalogue"
            />
            <span>The details make the difference.</span>
          </div>
        </div>
      </div>
    );
  return (
    <div className="wrap admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-heading">
          <Link to="/admin" className="admin-store-title">
            Store management<span>Common / demo store team</span>
          </Link>
          <button
            type="button"
            className="icon-button admin-menu-toggle"
            aria-label="Toggle management navigation"
            aria-expanded={menu}
            aria-controls="admin-nav"
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
        </div>
        <nav
          id="admin-nav"
          className={menu ? "is-open" : ""}
          aria-label="Store management"
        >
          {navGroups.map((group) => (
            <div className="admin-nav-group" key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map(([path, label]) => (
                <NavLink
                  key={path}
                  to={`/admin${path ? `/${path}` : ""}`}
                  end={!path}
                  onClick={() => setMenu(false)}
                >
                  {label}
                  <Icon name="arrow" />
                </NavLink>
              ))}
            </div>
          ))}
          <Link className="admin-back-store" to="/home">
            View the store
            <Icon name="northeast" />
          </Link>
        </nav>
      </aside>
      <section className="admin-main" aria-label="Store management workspace">
        <div className="admin-demo-line">
          <span>Demo store team</span>
          <span>Session changes · no live transactions</span>
        </div>
        <ScreenBoundary>
          <Routes>
            <Route index element={<Overview />} />
            <Route path="products" element={<Products />} />
            <Route path="products/new" element={<ProductEditor key="new" />} />
            <Route path="products/:id" element={<ProductEditor />} />
            <Route path="categories" element={<Categories />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="returns" element={<Returns />} />
            <Route path="audit" element={<Audit />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="collections" element={<Collections />} />
            <Route path="metrics" element={<Metrics />} />
            <Route
              path="*"
              element={
                <AdminEmpty
                  title="This management page doesn’t exist."
                  description="Choose a section from the menu or return to the overview."
                >
                  <Link to="/admin" className="button red">
                    Store overview
                    <Icon />
                  </Link>
                </AdminEmpty>
              }
            />
          </Routes>
        </ScreenBoundary>
      </section>
    </div>
  );
}

function Overview() {
  const { state } = useCommerce();
  const paid = state.orders.filter(
    (o) => o.payment === "paid" || o.payment === "refunded",
  );
  const captured = paid.reduce((t, o) => t + o.total, 0);
  const refunded = paid.reduce((t, o) => t + o.refunded, 0);
  const low = state.products
    .filter((p) => p.status === "published")
    .flatMap((p) =>
      p.variants.filter((v) => v.stock <= 5).map((v) => ({ p, v })),
    );
  const ready = state.orders.filter(
    (o) => ["paid", "packing"].includes(o.status) && o.refundStatus === "none",
  );
  const waiting = state.orders.filter(
    (o) =>
      o.payment === "pending" ||
      o.refundStatus === "pending" ||
      o.refundStatus === "failed",
  );
  const returns = state.returns.filter(
    (r) => !["declined", "refunded"].includes(r.status),
  );
  const failed = state.mail.filter((m) => m.status === "failed");
  const tasks = [
    {
      to: "orders",
      title: "Orders to prepare",
      description: "Paid and ready for the next step.",
      count: ready.length,
    },
    {
      to: "orders?filter=attention",
      title: "Payments & refunds to review",
      description: "Unresolved money movements block shipping.",
      count: waiting.length,
    },
    {
      to: "returns",
      title: "Open return cases",
      description: "Decisions, physical receipt, and refunds.",
      count: returns.length,
    },
    {
      to: "notifications",
      title: "Emails to retry",
      description: "Delivery issues never change an order.",
      count: failed.length,
    },
  ];
  return (
    <>
      <Heading
        title="Store overview"
        description="The details that need your attention, all in one place."
      >
        <Link to="/admin/products/new" className="button red">
          Add a product
          <Icon name="plus" />
        </Link>
      </Heading>
      <div className="admin-stat-strip">
        <div>
          <span>Net sandbox sales</span>
          <strong>{money(captured - refunded)}</strong>
        </div>
        <div>
          <span>Captured orders</span>
          <strong>{paid.length}</strong>
        </div>
        <div>
          <span>Published products</span>
          <strong>
            {state.products.filter((p) => p.status === "published").length}
          </strong>
        </div>
        <Link className="text-link" to="/admin/metrics">
          View definitions & metrics
          <Icon />
        </Link>
      </div>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Keep things moving.</h2>
          <span>Live demo state</span>
        </div>
        <div className="admin-task-list">
          {tasks.map((task) => (
            <Link to={`/admin/${task.to}`} key={task.title}>
              <div>
                <h3>{task.title}</h3>
                <p>{task.description}</p>
              </div>
              <strong>{task.count}</strong>
              <Icon />
            </Link>
          ))}
        </div>
      </section>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Recent orders</h2>
          <Link className="text-link" to="/admin/orders">
            All orders
            <Icon />
          </Link>
        </div>
        {state.orders.length ? (
          <OrderTable orders={state.orders.slice(0, 5)} />
        ) : (
          <AdminEmpty
            title="The order desk is clear."
            description="New sandbox purchases will appear here after checkout."
          />
        )}
      </section>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Stock to keep an eye on</h2>
          <Link className="text-link" to="/admin/inventory?filter=low">
            Manage inventory
            <Icon />
          </Link>
        </div>
        {low.length ? (
          <div className="admin-simple-list">
            {low.slice(0, 5).map(({ p, v }) => (
              <Link
                key={v.id}
                to={`/admin/inventory?q=${encodeURIComponent(v.sku)}`}
              >
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {v.sku} · {v.color} / {v.size}
                  </small>
                </span>
                <span className={v.stock === 0 ? "admin-danger" : ""}>
                  {v.stock} available
                </span>
                <Icon />
              </Link>
            ))}
          </div>
        ) : (
          <p className="admin-muted">
            Every published variant has more than five units available.
          </p>
        )}
      </section>
    </>
  );
}

function Products() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.products.filter(
          (p) =>
            (f.filter === "all" || p.status === f.filter) &&
            `${p.name} ${p.brand} ${p.variants.map((v) => v.sku).join(" ")}`
              .toLowerCase()
              .includes(f.query.toLowerCase()),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Products"
        description="Considered objects, with every detail in order."
      >
        <Link to="/admin/products/new" className="button red">
          Add a product
          <Icon name="plus" />
        </Link>
      </Heading>
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search products, brands, or SKUs"
      >
        <SelectFilter
          label="Publication"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All products"],
            ["published", "Published"],
            ["draft", "Drafts"],
            ["archived", "Archived"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={[
              "Product",
              "Department",
              "Price",
              "Available",
              "Publication",
              "",
            ]}
            label="Product catalogue"
          >
            {page.rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link
                    className="admin-product-cell"
                    to={`/admin/products/${p.id}`}
                  >
                    <ProductImage image={p.image} alt={p.alt} />
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.brand} · {p.variants.length} variant
                        {p.variants.length !== 1 ? "s" : ""}
                      </small>
                    </span>
                  </Link>
                </td>
                <td data-label="Department">
                  {state.categories.find((c) => c.id === p.category)?.short ||
                    p.category}
                </td>
                <td data-label="Price">{money(p.price)}</td>
                <td data-label="Available">{stock(p)} units</td>
                <td data-label="Publication">
                  <Status value={p.status} />
                </td>
                <td>
                  <Link
                    to={`/admin/products/${p.id}`}
                    className="text-link"
                    aria-label={`Edit ${p.name}`}
                  >
                    Edit
                    <Icon name="edit" />
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title={
            f.query || f.filter !== "all"
              ? "No products match this view."
              : "Your next good find starts here."
          }
          description={
            f.query || f.filter !== "all"
              ? "Try another search or publication filter."
              : "Add a product, its variants, and an image. Save a draft before it goes into the store."
          }
        >
          <Link to="/admin/products/new" className="button red">
            Add a product
            <Icon name="plus" />
          </Link>
        </AdminEmpty>
      )}
    </>
  );
}

function blankProduct(category: string): Product {
  return {
    id: newId("product"),
    name: "",
    brand: "",
    category,
    price: 0,
    image: "",
    alt: "",
    colors: [["Natural", "#dedbd0"]],
    new: Date.now(),
    description: "",
    details: "",
    status: "draft",
    variants: [
      {
        id: newId("variant"),
        sku: "",
        color: "Natural",
        size: "One size",
        stock: 0,
      },
    ],
  };
}
async function readLocalImage(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size < 1 ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error("Choose a JPEG, PNG, or WebP image smaller than 5 MB.");
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => b[i] === n);
  const webp =
    String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.slice(8, 12)) === "WEBP";
  if (!(
    (file.type === "image/jpeg" && jpeg) ||
    (file.type === "image/png" && png) ||
    (file.type === "image/webp" && webp)
  ))
    throw new Error(
      "The file contents do not match its image type. Choose another image.",
    );
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be opened. Try another file.");
  });
  const valid =
    bitmap.width >= 100 &&
    bitmap.height >= 100 &&
    bitmap.width <= 8000 &&
    bitmap.height <= 8000;
  bitmap.close();
  if (!valid)
    throw new Error("Use an image between 100 and 8,000 pixels on each side.");
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("The image could not be read. Choose it again."));
    reader.readAsDataURL(file);
  });
}
function ProductEditor() {
  const { id } = useParams();
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const original = state.products.find((p) => p.id === id);
  const [draft, setDraft] = useState<Product>(() =>
    structuredClone(original || blankProduct(state.categories[0]?.id || "")),
  );
  const [price, setPrice] = useState(() =>
    original ? (original.price / 100).toFixed(2) : "",
  );
  const [busy, setBusy] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [error, setError] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const mediaRequest = useRef(0);
  useEffect(() => {
    if (original) {
      setDraft(structuredClone(original));
      setPrice((original.price / 100).toFixed(2));
    }
    setSaved(false);
  }, [id]);
  if (id && !original)
    return (
      <AdminEmpty
        title="This product could not be found."
        description="It may have been removed from this demo session."
      >
        <Link className="button red" to="/admin/products">
          Back to products
          <Icon />
        </Link>
      </AdminEmpty>
    );
  function update<K extends keyof Product>(key: K, value: Product[K]) {
    setDraft((p) => ({ ...p, [key]: value }));
    setSaved(false);
  }
  function updateVariant(
    index: number,
    key: keyof Variant,
    value: string | number,
  ) {
    setDraft((p) => ({
      ...p,
      variants: p.variants.map((v, i) =>
        i === index ? { ...v, [key]: value } : v,
      ),
    }));
    setSaved(false);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const submitter = (e.nativeEvent as SubmitEvent)
        .submitter as HTMLButtonElement | null;
      const status =
        submitter?.value === "published" ? "published" : draft.status;
      const data = new FormData(e.currentTarget);
      const colorNames = [
        ...new Set(draft.variants.map((v) => v.color.trim())),
      ];
      const product: Product = {
        ...draft,
        name: draft.name.trim(),
        brand: draft.brand.trim(),
        price: cents(price),
        status,
        variants: draft.variants.map((v) => {
          const override = text(data, `variant-price-${v.id}`);
          return {
            ...v,
            sku: v.sku.trim(),
            color: v.color.trim(),
            size: v.size.trim(),
            price: override ? cents(override) : undefined,
          };
        }),
        colors: colorNames.map(
          (name) =>
            [
              name,
              draft.colors.find((c) => c[0] === name)?.[1] || "#dedbd0",
            ] as [string, string],
        ),
        sizes: [...new Set(draft.variants.map((v) => v.size.trim()))],
      };
      if (
        !product.category ||
        !state.categories.some((c) => c.id === product.category)
      )
        throw new Error("Choose an existing department.");
      if (!product.brand) throw new Error("Add the brand or maker name.");
      if (product.variants.some((v) => !v.color.trim() || !v.size.trim()))
        throw new Error(
          "Every variant needs a color and size. Use “One size” when appropriate.",
        );
      if (status === "published" && !draft.alt.trim())
        throw new Error("Add descriptive image text before publishing.");
      await run({ type: "saveProduct", product });
      setDraft(product);
      setSaved(true);
      notify(
        status === "published"
          ? "Product published in the demo store."
          : "Product saved.",
      );
      if (!id) navigate(`/admin/products/${product.id}`, { replace: true });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The product could not be saved. Try again.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const mediaOptions = [
    ...new Map(
      state.products
        .filter((p) => p.image && !p.image.startsWith("data:"))
        .map((p) => [p.image, p]),
    ).values(),
  ];
  return (
    <>
      <Heading
        title={id ? "Edit product" : "Add a product"}
        description={
          id
            ? draft.name || "Every detail, considered."
            : "Start with the essentials. Keep it a draft until everything is ready."
        }
      >
        <Link className="text-link" to="/admin/products">
          Back to products
          <Icon />
        </Link>
      </Heading>
      <form className="admin-product-editor" onSubmit={save} aria-busy={busy}>
        <div className="admin-editor-main">
          <section className="admin-form-section">
            <h2>Product details</h2>
            <div className="admin-field-grid">
              <label className="field admin-full">
                <span>Product name</span>
                <input
                  required
                  maxLength={140}
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Brand or maker</span>
                <input
                  required
                  maxLength={80}
                  value={draft.brand}
                  onChange={(e) => update("brand", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Department</span>
                <select
                  required
                  value={draft.category}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Price in USD</span>
                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  required
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    setSaved(false);
                  }}
                />
                <small>
                  Base price. A variant can have its own price below.
                </small>
              </label>
              <label className="field">
                <span>
                  Product badge <small>(optional)</small>
                </span>
                <input
                  maxLength={40}
                  value={draft.badge || ""}
                  onChange={(e) => update("badge", e.target.value)}
                />
              </label>
              <label className="field admin-full">
                <span>Description</span>
                <textarea
                  rows={4}
                  required={draft.status === "published"}
                  maxLength={2000}
                  value={draft.description}
                  onChange={(e) => update("description", e.target.value)}
                />
                <small>Describe the object in a few useful sentences.</small>
              </label>
              <label className="field admin-full">
                <span>
                  Materials, dimensions & details <small>(optional)</small>
                </span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={draft.details}
                  onChange={(e) => update("details", e.target.value)}
                />
              </label>
            </div>
          </section>
          <section className="admin-form-section">
            <div className="admin-section-heading">
              <div>
                <h2>Variants & stock</h2>
                <p>Each combination needs its own unique SKU.</p>
              </div>
              <button
                type="button"
                className="button outline"
                onClick={() =>
                  update("variants", [
                    ...draft.variants,
                    {
                      id: newId("variant"),
                      sku: "",
                      color: draft.variants[0]?.color || "Natural",
                      size: "One size",
                      stock: 0,
                    },
                  ])
                }
              >
                Add variant
                <Icon name="plus" />
              </button>
            </div>
            <div className="admin-variant-list">
              {draft.variants.map((v, i) => (
                <fieldset key={v.id} className="admin-variant">
                  <legend>Variant {i + 1}</legend>
                  <label className="field">
                    <span>SKU</span>
                    <input
                      required
                      maxLength={60}
                      value={v.sku}
                      onChange={(e) => updateVariant(i, "sku", e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Color</span>
                    <input
                      required
                      maxLength={40}
                      value={v.color}
                      onChange={(e) =>
                        updateVariant(i, "color", e.target.value)
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Size</span>
                    <input
                      required
                      maxLength={30}
                      value={v.size}
                      onChange={(e) => updateVariant(i, "size", e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Available units</span>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      required
                      value={v.stock}
                      onChange={(e) =>
                        updateVariant(i, "stock", Number(e.target.value))
                      }
                    />
                  </label>
                  <label className="field">
                    <span>
                      Price in USD <small>(optional)</small>
                    </span>
                    <input
                      name={`variant-price-${v.id}`}
                      type="number"
                      min="0.01"
                      max="100000"
                      step="0.01"
                      placeholder="Base price"
                      defaultValue={
                        v.price === undefined ? "" : (v.price / 100).toFixed(2)
                      }
                      onChange={() => setSaved(false)}
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={draft.variants.length === 1}
                    aria-label={`Remove variant ${i + 1}`}
                    onClick={() =>
                      update(
                        "variants",
                        draft.variants.filter((x) => x.id !== v.id),
                      )
                    }
                  >
                    <Icon name="close" />
                  </button>
                </fieldset>
              ))}
            </div>
            <div className="admin-swatch-editors">
              {[
                ...new Set(
                  draft.variants.map((v) => v.color.trim()).filter(Boolean),
                ),
              ].map((name) => (
                <label className="field" key={name}>
                  <span>{name} swatch</span>
                  <input
                    type="color"
                    value={
                      draft.colors.find((c) => c[0] === name)?.[1] || "#dedbd0"
                    }
                    onChange={(e) =>
                      update("colors", [
                        ...draft.colors.filter((c) => c[0] !== name),
                        [name, e.target.value],
                      ])
                    }
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
        <aside className="admin-editor-aside">
          <section className="admin-form-section">
            <h2>Product image</h2>
            {draft.image ? (
              <div className="admin-image-preview">
                <ProductImage
                  key={draft.image}
                  image={draft.image}
                  alt={draft.alt || "Product image preview"}
                />
              </div>
            ) : (
              <div className="admin-image-empty">
                <Icon name="box" />
                <span>No image selected</span>
              </div>
            )}
            <label className="field">
              <span>Choose from the demo library</span>
              <select
                value={draft.image.startsWith("data:") ? "local" : draft.image}
                onChange={(e) => {
                  if (e.target.value !== "local")
                    update("image", e.target.value);
                }}
              >
                <option value="">Select an image</option>
                {draft.image.startsWith("data:") && (
                  <option value="local">Your selected image</option>
                )}
                {mediaOptions.map((p) => (
                  <option value={p.image} key={p.image}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Or choose a local image</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={mediaBusy || busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  const request = ++mediaRequest.current;
                  setMediaError("");
                  if (!file) return;
                  setMediaBusy(true);
                  try {
                    const image = await readLocalImage(file);
                    if (request === mediaRequest.current)
                      update("image", image);
                  } catch (e) {
                    if (request === mediaRequest.current)
                      setMediaError(
                        e instanceof Error
                          ? e.message
                          : "Choose another image.",
                      );
                  } finally {
                    if (request === mediaRequest.current) setMediaBusy(false);
                  }
                }}
              />
              <small>
                JPEG, PNG, or WebP · up to 5 MB. Preview stays in this session;
                no file is uploaded.
              </small>
            </label>
            {mediaBusy && (
              <p className="admin-muted" role="status">
                Checking image…
              </p>
            )}
            {mediaError && <Notice tone="error">{mediaError}</Notice>}
            <label className="field">
              <span>Descriptive image text</span>
              <textarea
                rows={3}
                maxLength={240}
                value={draft.alt}
                onChange={(e) => update("alt", e.target.value)}
              />
              <small>
                Describe the object and any meaningful visual detail.
              </small>
            </label>
          </section>
          <section className="admin-form-section">
            <h2>Publication</h2>
            <label className="field">
              <span>Product status</span>
              <select
                value={draft.status}
                onChange={(e) =>
                  update("status", e.target.value as Product["status"])
                }
              >
                <option value="draft">Draft — hidden from the store</option>
                <option value="published">
                  Published — visible in the store
                </option>
                {original?.status === "archived" && (
                  <option value="archived">
                    Archived — unavailable to buy
                  </option>
                )}
              </select>
            </label>
            <p className="admin-muted">
              Publishing needs a name, price, image, description, and valid
              variants. Archiving keeps past order details intact.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            {saved && <Notice tone="success">Your changes are saved.</Notice>}
            <div className="admin-save-actions">
              <button
                type="submit"
                className="button red"
                disabled={busy || mediaBusy}
              >
                {busy ? "Saving…" : "Save product"}
                <Icon name="check" />
              </button>
              {draft.status !== "published" && (
                <button
                  type="submit"
                  name="publication"
                  value="published"
                  className="button outline"
                  disabled={busy || mediaBusy}
                >
                  Save & publish
                  <Icon name="arrow" />
                </button>
              )}
            </div>
          </section>
        </aside>
      </form>
      {original && original.status !== "archived" && (
        <section className="admin-archive">
          <div>
            <h2>Take it off the shelf</h2>
            <p>
              Archive this product to stop new purchases. It can be published
              again later.
            </p>
          </div>
          <ConfirmButton
            danger
            title="Archive this product?"
            description="It will no longer be available in the store. Existing orders keep their original details. Unsaved edits are not included."
            onConfirm={async () => {
              await run({
                type: "saveProduct",
                product: { ...original, status: "archived" },
              });
              notify("Product archived.");
              navigate("/admin/products?filter=archived");
            }}
          >
            Archive product
          </ConfirmButton>
        </section>
      )}
    </>
  );
}

function Categories() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Category | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.categories;
  return (
    <>
      <Heading
        title="Departments"
        description="A clear home for every object in the store."
      />
      <div className="admin-split">
        <section>
          {rows.length ? (
            <div className="admin-category-list">
              {rows.map((c) => (
                <article key={c.id}>
                  <div>
                    <h2>{c.label}</h2>
                    <p>{c.sub}</p>
                    <small>
                      {state.products.filter((p) => p.category === c.id).length}{" "}
                      products · /{c.id}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="button outline"
                    onClick={() => setEditing(c)}
                  >
                    Edit
                    <Icon name="edit" />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <AdminEmpty
              title="Make room for your catalogue."
              description="Add a department before assigning your products."
            />
          )}
        </section>
        <section className="admin-form-section admin-inline-editor">
          <h2>{editing ? "Edit department" : "Add a department"}</h2>
          <ActionForm
            key={`${editing?.id || "new"}-${version}`}
            submitLabel={editing ? "Save department" : "Add department"}
            success="Department saved."
            onSubmit={async (data) => {
              const label = text(data, "label");
              const category: Category = {
                id: editing?.id || text(data, "id"),
                label,
                short: text(data, "short"),
                sub: text(data, "sub"),
                icon: editing?.icon || "box",
              };
              if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(category.id))
                throw new Error(
                  "Use letters, numbers, and hyphens for the department ID.",
                );
              if (
                !editing &&
                state.categories.some(
                  (c) => c.id.toLowerCase() === category.id.toLowerCase(),
                )
              )
                throw new Error(
                  "This department ID is already in use. Choose another.",
                );
              if (!category.short)
                throw new Error("Add a short navigation name.");
              await run({ type: "saveCategory", category });
              notify("Department saved.");
              setEditing(null);
              setVersion((v) => v + 1);
            }}
          >
            <Field
              label="Department name"
              name="label"
              defaultValue={editing?.label}
            />
            <Field
              label="Short navigation name"
              name="short"
              defaultValue={editing?.short}
            />
            <Field
              label="Description"
              name="sub"
              defaultValue={editing?.sub}
              required={false}
            />
            {!editing && (
              <Field
                label="Department ID"
                name="id"
                hint="Stable URL-friendly ID, for example Outdoor."
                pattern="[A-Za-z0-9][A-Za-z0-9-]*"
              />
            )}
            {editing && (
              <p className="admin-muted">
                The ID stays “{editing.id}” so existing product assignments keep
                working.
              </p>
            )}
          </ActionForm>
          {editing && (
            <button
              className="text-link"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel editing
            </button>
          )}
        </section>
      </div>
    </>
  );
}

function Inventory() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const [adjusting, setAdjusting] = useState("");
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.products
          .flatMap((p) => p.variants.map((v) => ({ p, v })))
          .filter(
            ({ p, v }) =>
              `${p.name} ${v.sku} ${v.color} ${v.size}`
                .toLowerCase()
                .includes(f.query.toLowerCase()) &&
              (f.filter === "all" ||
                (f.filter === "low" && v.stock <= 5) ||
                (f.filter === "out" && v.stock === 0)),
          );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Inventory"
        description="Available units by variant. Every adjustment leaves a reason in the activity log."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search product, SKU, color, or size"
      >
        <SelectFilter
          label="Stock"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All variants"],
            ["low", "Low stock · 5 or fewer"],
            ["out", "Out of stock"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={[
              "Product / SKU",
              "Variant",
              "Publication",
              "Available",
              "",
            ]}
            label="Variant inventory"
          >
            {page.rows.map(({ p, v }) => (
              <Fragment key={v.id}>
                <tr>
                  <td>
                    <Link
                      className="admin-product-cell"
                      to={`/admin/products/${p.id}`}
                    >
                      <ProductImage image={p.image} alt={p.alt} />
                      <span>
                        <strong>{p.name}</strong>
                        <small>{v.sku}</small>
                      </span>
                    </Link>
                  </td>
                  <td data-label="Variant">
                    {v.color} / {v.size}
                  </td>
                  <td data-label="Publication">
                    <Status value={p.status} />
                  </td>
                  <td data-label="Available">
                    <strong className={v.stock <= 5 ? "admin-danger" : ""}>
                      {v.stock}
                    </strong>
                  </td>
                  <td>
                    <button
                      className="button outline"
                      type="button"
                      aria-expanded={adjusting === v.id}
                      onClick={() =>
                        setAdjusting(adjusting === v.id ? "" : v.id)
                      }
                    >
                      {adjusting === v.id ? "Close" : "Adjust stock"}
                      <Icon name={adjusting === v.id ? "close" : "plus"} />
                    </button>
                  </td>
                </tr>
                {adjusting === v.id && (
                  <tr className="admin-expanded-row">
                    <td colSpan={5}>
                      <ActionForm
                        className="admin-stock-form"
                        submitLabel="Record adjustment"
                        onSubmit={async (data) => {
                          const delta = Number(data.get("delta"));
                          if (delta === 0)
                            throw new Error(
                              "Enter the number of units to add or remove. Zero makes no change.",
                            );
                          await run({
                            type: "adjustStock",
                            productId: p.id,
                            variantId: v.id,
                            delta,
                            reason: text(data, "reason"),
                          });
                          notify(`Stock adjusted for ${v.sku}.`);
                          setAdjusting("");
                        }}
                      >
                        <Field
                          label="Unit adjustment"
                          name="delta"
                          type="number"
                          min={-v.stock}
                          max={100000}
                          hint={`Current: ${v.stock}. Use a minus value to remove units.`}
                        />
                        <Field
                          label="Reason"
                          name="reason"
                          hint="For example, delivery received or damaged stock."
                        />
                      </ActionForm>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No variants match this view."
          description="Try a different search or stock filter. Add product variants from the product editor."
        >
          <Link to="/admin/products" className="button outline">
            Go to products
            <Icon />
          </Link>
        </AdminEmpty>
      )}
    </>
  );
}

function OrderTable({ orders }: { orders: Order[] }) {
  return (
    <Table
      headers={["Order", "Customer", "Payment", "Fulfillment", "Total", ""]}
      label="Orders"
    >
      {orders.map((o) => (
        <tr key={o.id}>
          <td data-label="Order">
            <Link className="admin-record-link" to={`/admin/orders/${o.id}`}>
              {o.id}
            </Link>
            <small className="admin-cell-small">{date(o.date)}</small>
          </td>
          <td data-label="Customer">
            <span>{o.address.name}</span>
            <small className="admin-cell-small">{o.email}</small>
          </td>
          <td data-label="Payment">
            <Status
              value={
                o.refundStatus === "pending" || o.refundStatus === "failed"
                  ? `refund ${o.refundStatus}`
                  : o.payment
              }
            />
          </td>
          <td data-label="Fulfillment">
            <Status value={o.status} />
          </td>
          <td data-label="Total">{money(o.total)}</td>
          <td>
            <Link
              className="text-link"
              to={`/admin/orders/${o.id}`}
              aria-label={`Open order ${o.id}`}
            >
              Open
              <Icon />
            </Link>
          </td>
        </tr>
      ))}
    </Table>
  );
}
function Orders() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.orders.filter(
          (o) =>
            `${o.id} ${o.email} ${o.address.name} ${o.items.map((l) => l.name).join(" ")}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" ||
              (f.filter === "attention" &&
                (o.payment === "pending" ||
                  ["pending", "failed"].includes(o.refundStatus))) ||
              o.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Orders"
        description="From the first payment to the final doorstep."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search order reference, customer, or product"
      >
        <SelectFilter
          label="Queue"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All orders"],
            ["attention", "Needs attention"],
            ["pending", "Awaiting payment"],
            ["paid", "Paid, ready to prepare"],
            ["packing", "Packing"],
            ["shipped", "Shipped"],
            ["delivered", "Delivered"],
            ["cancelled", "Cancelled"],
            ["refunded", "Refunded"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <OrderTable orders={page.rows} />
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="The order desk is clear."
          description={
            f.query || f.filter !== "all"
              ? "No orders match this search and queue. Try another view."
              : "Completed sandbox checkouts will appear here with payment and fulfillment details."
          }
        />
      )}
    </>
  );
}
function OrderDetail() {
  const { id } = useParams();
  const { state, run, notify } = useCommerce();
  const order = state.orders.find((o) => o.id === id);
  if (!order)
    return (
      <AdminEmpty
        title="This order could not be found."
        description="Check the reference or find it in the order queue."
      >
        <Link to="/admin/orders" className="button red">
          Back to orders
          <Icon />
        </Link>
      </AdminEmpty>
    );
  const o = order;
  const canPrepare = o.payment === "paid" && o.refundStatus === "none";
  const cancellationEvent = [...o.timeline]
    .reverse()
    .find((t) => t.title.startsWith("Cancellation "));
  const cancellation = Boolean(
    cancellationEvent?.title.startsWith("Cancellation requested") &&
    o.refundStatus === "pending",
  );
  return (
    <>
      <Heading
        title={o.id}
        description={`Placed ${date(o.date)} · ${o.address.name}`}
      >
        <Link to="/admin/orders" className="text-link">
          Back to orders
          <Icon />
        </Link>
      </Heading>
      <div className="admin-order-status">
        <Status value={o.status} />
        <Status value={`payment ${o.payment}`} />
        {o.refundStatus !== "none" && (
          <Status value={`refund ${o.refundStatus}`} />
        )}
      </div>
      {cancellation && (
        <section className="admin-request-decision">
          <h2>Customer cancellation requested</h2>
          <p>
            Shipping is blocked while you review this request. Approval keeps
            the order blocked until its refund is confirmed.
          </p>
          <div className="button-row">
            <AsyncButton
              primary
              onClick={async () => {
                await run({
                  type: "resolveCancellation",
                  id: o.id,
                  approve: true,
                });
                notify("Cancellation approved. Confirm the refund to finish.");
              }}
            >
              Approve cancellation
              <Icon name="check" />
            </AsyncButton>
            <ConfirmButton
              title="Decline this cancellation?"
              description="The order can return to the shipping queue. No money or stock changes."
              onConfirm={async () => {
                await run({
                  type: "resolveCancellation",
                  id: o.id,
                  approve: false,
                });
                notify("Cancellation declined.");
              }}
            >
              Decline cancellation
            </ConfirmButton>
          </div>
        </section>
      )}
      {!cancellation && o.refundStatus === "pending" && (
        <Notice tone="warning" title="Refund awaiting confirmation">
          Shipping remains blocked. Resolve the sandbox refund below.
        </Notice>
      )}
      {o.refundStatus === "failed" && (
        <Notice tone="error" title="Refund failed — shipping is blocked">
          No money or stock has been restored. Review the failed request, then
          confirm a successful sandbox outcome below.
        </Notice>
      )}
      {o.payment === "pending" && (
        <Notice tone="warning" title="Payment needs reconciliation">
          The provider outcome is pending. Check the simulated result before
          preparing this order.
        </Notice>
      )}
      <div className="admin-order-layout">
        <div>
          <section className="admin-form-section">
            <h2>Purchased items</h2>
            <div className="admin-order-items">
              {o.items.map((l) => (
                <div key={l.id}>
                  <ProductImage image={l.image} alt={l.name} />
                  <span>
                    <strong>{l.name}</strong>
                    <small>{l.variant}</small>
                    <small>
                      Qty {l.qty} · {money(l.price)} each
                    </small>
                  </span>
                  <strong>{money(l.price * l.qty)}</strong>
                </div>
              ))}
            </div>
            <dl className="admin-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{money(o.subtotal)}</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{money(o.shipping)}</dd>
              </div>
              <div>
                <dt>Discount</dt>
                <dd>−{money(o.discount)}</dd>
              </div>
              <div className="admin-total">
                <dt>Order total</dt>
                <dd>{money(o.total)}</dd>
              </div>
              {o.refunded > 0 && (
                <div>
                  <dt>Refunded</dt>
                  <dd>{money(o.refunded)}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="admin-form-section">
            <h2>Fulfillment</h2>
            {["paid", "packing"].includes(o.status) ? (
              <>
                <p className="admin-muted">
                  Prepare the paid order, then record its tracking reference
                  before dispatch.
                </p>
                {!canPrepare && (
                  <p className="admin-danger">
                    Resolve the payment or refund before packing or shipping.
                  </p>
                )}
                {o.status === "paid" && (
                  <AsyncButton
                    disabled={!canPrepare}
                    onClick={async () => {
                      await run({ type: "packOrder", id: o.id });
                      notify("Order marked as packing.");
                    }}
                  >
                    Mark as packing
                    <Icon name="box" />
                  </AsyncButton>
                )}
                {canPrepare && (
                  <ActionForm
                    key={o.id}
                    submitLabel="Mark as shipped"
                    success="Tracking saved and order marked as shipped."
                    onSubmit={async (data) => {
                      await run({
                        type: "shipOrder",
                        id: o.id,
                        tracking: text(data, "tracking"),
                      });
                      notify("Shipment recorded.");
                    }}
                  >
                    <Field
                      label="Carrier & tracking reference"
                      name="tracking"
                      defaultValue={o.tracking}
                      hint="For example, Demo carrier · DEMO-1048. No carrier request is made."
                    />
                  </ActionForm>
                )}
              </>
            ) : o.status === "shipped" ? (
              <>
                <p>
                  Tracking reference: <strong>{o.tracking}</strong>
                </p>
                <AsyncButton
                  onClick={async () => {
                    await run({ type: "deliverOrder", id: o.id });
                    notify("Delivery recorded.");
                  }}
                >
                  Mark as delivered
                  <Icon name="check" />
                </AsyncButton>
              </>
            ) : o.status === "delivered" ? (
              <p>
                Delivery recorded.{" "}
                {o.tracking && (
                  <>
                    Tracking reference: <strong>{o.tracking}</strong>.
                  </>
                )}
              </p>
            ) : (
              <p className="admin-muted">
                {o.status === "refunded"
                  ? "Refunded orders do not enter the shipping queue."
                  : o.status === "cancelled"
                    ? "This order is cancelled."
                    : "Fulfillment starts after confirmed payment."}
              </p>
            )}
          </section>
          <section className="admin-form-section">
            <h2>Order history</h2>
            <ol className="admin-timeline">
              {o.timeline.map((event, i) => (
                <li key={`${event.title}-${i}`}>
                  <strong>{event.title}</strong>
                  <span>{event.date}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside>
          <section className="admin-form-section">
            <h2>Customer & delivery</h2>
            <p>{o.address.name}</p>
            <p className="admin-wrap-text">{o.email}</p>
            <address>
              {o.address.line1}
              <br />
              {o.address.city}, {o.address.postalCode}
              <br />
              {o.address.country}
            </address>
            <p className="admin-muted">Synthetic demo contact details.</p>
          </section>
          <section className="admin-form-section">
            <h2>Payment & refunds</h2>
            <dl className="admin-facts">
              <div>
                <dt>Payment</dt>
                <dd>
                  <Status value={o.payment} />
                </dd>
              </div>
              <div>
                <dt>Captured</dt>
                <dd>
                  {money(
                    ["paid", "refunded"].includes(o.payment) ? o.total : 0,
                  )}
                </dd>
              </div>
              <div>
                <dt>Refunded</dt>
                <dd>{money(o.refunded)}</dd>
              </div>
              <div>
                <dt>Remaining</dt>
                <dd>
                  {money(o.payment === "paid" ? o.total - o.refunded : 0)}
                </dd>
              </div>
            </dl>
            {o.payment === "pending" && (
              <AsyncButton
                onClick={async () => {
                  await run({ type: "reconcileOrder", id: o.id });
                  notify("Sandbox payment reconciled as paid.");
                }}
              >
                Reconcile as paid
                <Icon name="check" />
              </AsyncButton>
            )}
            {o.refundStatus === "failed" && (
              <AsyncButton
                onClick={() => run({ type: "reconcileOrder", id: o.id })}
              >
                Review failed refund
                <Icon name="return" />
              </AsyncButton>
            )}
            {o.payment === "paid" && o.total > o.refunded && !cancellation && (
              <RefundEditor
                key={`${o.id}-${o.refunded}-${o.refundStatus}`}
                order={o}
              />
            )}
            {!["paid", "refunded"].includes(o.payment) &&
              o.status !== "cancelled" && (
                <ConfirmButton
                  danger
                  title="Cancel this unpaid order?"
                  description="The demo reservation will be released. This does not create a refund or a payment."
                  onConfirm={async () => {
                    await run({ type: "cancelOrder", id: o.id });
                    notify("Unpaid order cancelled.");
                  }}
                >
                  Cancel unpaid order
                </ConfirmButton>
              )}
          </section>
        </aside>
      </div>
    </>
  );
}
function RefundEditor({ order: o }: { order: Order }) {
  const { run, notify } = useCommerce();
  const [amount, setAmount] = useState(
    ((o.total - o.refunded) / 100).toFixed(2),
  );
  const [outcome, setOutcome] = useState<"succeeded" | "failed">("succeeded");
  return (
    <div className="admin-refund-editor">
      <h3>
        {o.refundStatus === "pending"
          ? "Resolve the pending refund"
          : "Issue a sandbox refund"}
      </h3>
      <p className="admin-muted">
        A refund changes the payment balance. Unfulfilled, fully refunded orders
        restore stock once. Shipped returns need physical receipt.
      </p>
      <label className="field">
        <span>Refund amount in USD</span>
        <input
          type="number"
          required
          min="0.01"
          step="0.01"
          max={(o.total - o.refunded) / 100}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Simulated provider outcome</span>
        <select
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as "succeeded" | "failed")}
        >
          <option value="succeeded">Succeeded</option>
          <option value="failed">Failed — keep shipping blocked</option>
        </select>
      </label>
      <ConfirmButton
        danger
        title={
          outcome === "failed"
            ? "Record a failed sandbox refund?"
            : "Confirm this sandbox refund?"
        }
        description={`${outcome === "failed" ? "The refund will fail and block shipping." : "The remaining captured balance will be reduced."} Amount: ${amount || "0"} USD. No real money moves.`}
        onConfirm={async () => {
          await run({
            type: "refundOrder",
            id: o.id,
            amount: cents(amount),
            outcome,
          });
          notify(
            outcome === "succeeded"
              ? "Sandbox refund recorded."
              : "Failed refund recorded for review.",
          );
        }}
      >
        {outcome === "failed" ? "Simulate failed refund" : "Confirm refund"}
      </ConfirmButton>
    </div>
  );
}

function Returns() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.returns.filter(
          (r) =>
            `${r.id} ${r.orderId} ${r.reason}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" || r.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Returns"
        description="A decision, a physical receipt, and a refund are separate steps."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search case, order, or reason"
      >
        <SelectFilter
          label="Case status"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All returns"],
            ["requested", "Needs decision"],
            ["approved", "Awaiting receipt"],
            ["received", "Ready to refund"],
            ["refunded", "Refunded"],
            ["declined", "Declined"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <div className="admin-return-list">
            {page.rows.map((r) => (
              <ReturnCase key={r.id} request={r} />
            ))}
          </div>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No returns to work through."
          description={
            f.query || f.filter !== "all"
              ? "No cases match this search or status. Try another view."
              : "Return requests from delivered orders appear here. You can start a request from a customer order in the account area."
          }
        >
          <Link to="/account/orders" className="button outline">
            View customer orders
            <Icon />
          </Link>
        </AdminEmpty>
      )}
    </>
  );
}
function ReturnCase({ request: r }: { request: ReturnRequest }) {
  const { state, run, notify } = useCommerce();
  const [condition, setCondition] = useState<"" | "resaleable" | "damaged">(
    r.condition || "",
  );
  const [restock, setRestock] = useState(r.restock || false);
  const [note, setNote] = useState(r.note || "");
  const order = state.orders.find((o) => o.id === r.orderId);
  const lines = order?.items.filter((l) => r.itemIds.includes(l.id)) || [];
  const gross = lines.reduce(
    (t, l) => t + l.price * (r.quantities?.[l.id] ?? l.qty),
    0,
  );
  const amount =
    order && order.subtotal
      ? Math.round((gross * (order.subtotal - order.discount)) / order.subtotal)
      : gross;
  return (
    <article className="admin-return-case">
      <div className="admin-section-heading">
        <div>
          <h2>{r.id}</h2>
          <Link className="text-link" to={`/admin/orders/${r.orderId}`}>
            Order {r.orderId}
            <Icon />
          </Link>
        </div>
        <Status value={r.status} />
      </div>
      <div className="admin-return-body">
        <div>
          <h3>{r.reason}</h3>
          {r.notes && <p>{r.notes}</p>}
          <ul>
            {lines.map((l) => (
              <li key={l.id}>
                {r.quantities?.[l.id] ?? l.qty} × {l.name}{" "}
                <span>{l.variant}</span>
              </li>
            ))}
          </ul>
          <p className="admin-muted">
            Original paid item allocation: {money(amount)}. Delivery is
            separate.
          </p>
          {r.condition && (
            <p>
              Inspected condition:{" "}
              <strong>
                {r.condition === "resaleable" ? "Saleable" : "Damaged"}
              </strong>
              .{" "}
              {r.restock
                ? "Selected units returned to stock."
                : "Units were not returned to stock."}
            </p>
          )}
          {r.note && (
            <p>
              <strong>Store team note:</strong> {r.note}
            </p>
          )}
        </div>
        <div className="admin-return-actions">
          {r.status === "requested" && (
            <>
              <label className="field">
                <span>
                  Decision note <small>(optional)</small>
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <AsyncButton
                primary
                onClick={async () => {
                  await run({
                    type: "updateReturn",
                    id: r.id,
                    status: "approved",
                    note,
                  });
                  notify("Return approved. Awaiting physical receipt.");
                }}
              >
                Approve return
                <Icon name="check" />
              </AsyncButton>
              <ConfirmButton
                danger
                title="Decline this return?"
                description="The customer will see the declined case and your decision note. No stock or payment amount changes."
                onConfirm={() =>
                  run({
                    type: "updateReturn",
                    id: r.id,
                    status: "declined",
                    note,
                  })
                }
              >
                Decline return
              </ConfirmButton>
            </>
          )}
          {r.status === "approved" && (
            <>
              <p>
                Inspect the selected quantities before recording physical
                receipt.
              </p>
              <label className="field">
                <span>Inspected condition</span>
                <select
                  required
                  value={condition}
                  onChange={(e) => {
                    const next = e.target.value as typeof condition;
                    setCondition(next);
                    if (next !== "resaleable") setRestock(false);
                  }}
                >
                  <option value="">Choose the condition</option>
                  <option value="resaleable">
                    Saleable — suitable for the store
                  </option>
                  <option value="damaged">Damaged — keep out of stock</option>
                </select>
              </label>
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={restock}
                  disabled={condition !== "resaleable"}
                  onChange={(e) => setRestock(e.target.checked)}
                />
                <span>Add received units to available stock</span>
              </label>
              <label className="field">
                <span>
                  Inspection note <small>(optional)</small>
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <ConfirmButton
                title="Record this physical receipt?"
                description={
                  restock
                    ? "The selected received quantities will return to available stock once. The refund is a separate step."
                    : "The selected quantities will be recorded as received without increasing available stock. The refund is a separate step."
                }
                onConfirm={async () => {
                  if (!condition)
                    throw new Error(
                      "Choose the inspected condition before receiving these items.",
                    );
                  await run({
                    type: "updateReturn",
                    id: r.id,
                    status: "received",
                    condition,
                    restock,
                    note,
                  });
                  notify("Return receipt recorded.");
                }}
              >
                Record received items
              </ConfirmButton>
            </>
          )}
          {r.status === "received" && (
            <>
              <p>
                Physical receipt is recorded. Confirm the sandbox refund to
                close the case.
              </p>
              <ConfirmButton
                danger
                title="Refund this received return?"
                description={`Refund the selected items’ original paid allocation of ${money(amount)}, within the remaining captured balance. No real money moves.`}
                onConfirm={async () => {
                  await run({
                    type: "updateReturn",
                    id: r.id,
                    status: "refunded",
                  });
                  notify("Return refund recorded.");
                }}
              >
                Refund {money(amount)}
              </ConfirmButton>
            </>
          )}
          {r.status === "refunded" && (
            <p className="admin-muted">
              Receipt and refund are recorded. This case is complete.
            </p>
          )}
          {r.status === "declined" && (
            <p className="admin-muted">
              The request was declined. Stock and payment remain unchanged.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function Audit() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.audit.filter((a) =>
          `${a.actor} ${a.action} ${a.detail}`
            .toLowerCase()
            .includes(f.query.toLowerCase()),
        );
  const page = usePage(rows, 15);
  return (
    <>
      <Heading
        title="Activity log"
        description="A read-only history of consequential changes in this demo session."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search action, team member, or reference"
      />
      {rows.length ? (
        <>
          <Table
            headers={["When", "Who", "Action", "Reference / detail"]}
            label="Management activity history"
          >
            {page.rows.map((a) => (
              <tr key={a.id}>
                <td data-label="When">
                  <time dateTime={a.date}>
                    {date(a.date)}
                    <small className="admin-cell-small">
                      {new Date(a.date).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  </time>
                </td>
                <td data-label="Who">{a.actor}</td>
                <td data-label="Action" className="admin-action-name">
                  {a.action}
                </td>
                <td data-label="Detail" className="admin-wrap-text">
                  {a.detail}
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No activity matches this view."
          description="Product edits, stock adjustments, fulfillment, and refunds are recorded here as you work."
        />
      )}
    </>
  );
}
function Notifications() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.mail.filter(
          (m) =>
            `${m.subject} ${m.recipient}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" || m.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Email delivery"
        description="Order messages have their own delivery history. A retry never repeats the order action."
      />
      <Notice title="Development inbox">
        Messages are simulated. No email is sent to these recipients.
      </Notice>
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search recipient or subject"
      >
        <SelectFilter
          label="Delivery"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All messages"],
            ["failed", "Failed"],
            ["queued", "Queued"],
            ["sent", "Sent"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={["Message", "Recipient", "Delivery", "Attempts", "Action"]}
            label="Transactional email delivery"
          >
            {page.rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <strong>{m.subject}</strong>
                  <small className="admin-cell-small">{m.id}</small>
                </td>
                <td data-label="Recipient" className="admin-wrap-text">
                  {m.recipient}
                </td>
                <td data-label="Delivery">
                  <Status value={m.status} />
                </td>
                <td data-label="Attempts">{m.attempts} / 5</td>
                <td>
                  {m.status === "failed" ? (
                    m.attempts < 5 ? (
                      <AsyncButton
                        onClick={async () => {
                          await run({ type: "retryMail", id: m.id });
                          notify("Demo email retry succeeded.");
                        }}
                      >
                        Retry delivery
                        <Icon name="mail" />
                      </AsyncButton>
                    ) : (
                      <span className="admin-danger">Retry limit reached</span>
                    )
                  ) : (
                    <span className="admin-muted">
                      {m.status === "queued"
                        ? "Awaiting delivery"
                        : "Delivered"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No messages in this view."
          description="Order confirmations and status messages will appear here with independent delivery status."
        />
      )}
    </>
  );
}
function Reviews() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.reviews.filter(
          (r) =>
            `${r.title} ${r.body} ${state.products.find((p) => p.id === r.productId)?.name}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" || r.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Reviews"
        description="Moderate visibility without changing a customer’s rating or words."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search reviews or products"
      >
        <SelectFilter
          label="Visibility"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All reviews"],
            ["pending", "Pending"],
            ["published", "Published"],
            ["hidden", "Hidden"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <div className="admin-review-list">
            {page.rows.map((r) => (
              <article key={r.id}>
                <div className="admin-review-context">
                  <Link
                    className="text-link"
                    to={`/admin/products/${r.productId}`}
                  >
                    {state.products.find((p) => p.id === r.productId)?.name ||
                      "Unavailable product"}
                    <Icon />
                  </Link>
                  <Status value={r.status} />
                </div>
                <div className="admin-review-content">
                  <span className="admin-rating">
                    <Icon name="star" />
                    {r.rating} / 5
                  </span>
                  <div>
                    <h2>{r.title}</h2>
                    <p>{r.body}</p>
                  </div>
                  <div>
                    {r.status !== "published" && (
                      <AsyncButton
                        onClick={async () => {
                          await run({
                            type: "saveReview",
                            review: { ...r, status: "published" },
                          });
                          notify("Review published.");
                        }}
                      >
                        {r.status === "hidden"
                          ? "Restore review"
                          : "Publish review"}
                        <Icon name="check" />
                      </AsyncButton>
                    )}
                    {r.status !== "hidden" && (
                      <ConfirmButton
                        title="Hide this review?"
                        description="The review will leave the public product page. Its rating and words stay intact in the moderation history."
                        onConfirm={() =>
                          run({
                            type: "saveReview",
                            review: { ...r, status: "hidden" },
                          })
                        }
                      >
                        Hide review
                      </ConfirmButton>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No reviews in this view."
          description="Eligible purchase reviews will appear here for visibility moderation."
        />
      )}
    </>
  );
}

function Promotions() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.promotions;
  return (
    <>
      <Heading
        title="Promotions"
        description="Manage the demo store’s single-code percentage offers."
      />
      <div className="admin-split">
        <section>
          {rows.length ? (
            <Table
              headers={["Code", "Discount", "Status", "Actions"]}
              label="Promotional codes"
            >
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.code}</strong>
                  </td>
                  <td data-label="Discount">{p.percent}%</td>
                  <td data-label="Status">
                    <Status value={p.active ? "active" : "inactive"} />
                  </td>
                  <td>
                    <div className="button-row">
                      <button
                        className="button outline"
                        type="button"
                        onClick={() => setEditing(p)}
                      >
                        Edit
                        <Icon name="edit" />
                      </button>
                      <AsyncButton
                        onClick={async () => {
                          await run({
                            type: "savePromotion",
                            promotion: { ...p, active: !p.active },
                          });
                          notify(
                            p.active
                              ? "Promotion paused."
                              : "Promotion activated.",
                          );
                        }}
                      >
                        {p.active ? "Pause" : "Activate"}
                      </AsyncButton>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <AdminEmpty
              title="A little something for your customers."
              description="Create a percentage code and choose when it is active."
            />
          )}
          <p className="admin-footnote">
            The frontend supports one percentage code per order. Date schedules,
            eligibility rules, and usage limits belong to the future promotion
            service.
          </p>
        </section>
        <section className="admin-form-section admin-inline-editor">
          <h2>{editing ? "Edit promotion" : "Add a promotion"}</h2>
          <ActionForm
            key={`${editing?.id || "new"}-${version}`}
            submitLabel={editing ? "Save promotion" : "Add promotion"}
            onSubmit={async (data) => {
              const code = text(data, "code").toUpperCase();
              if (!/^[A-Z0-9-]{3,24}$/.test(code))
                throw new Error(
                  "Use 3–24 letters, numbers, or hyphens for the code.",
                );
              if (
                state.promotions.some(
                  (p) => p.id !== editing?.id && p.code.toUpperCase() === code,
                )
              )
                throw new Error(
                  "This code already exists. Edit the existing promotion.",
                );
              await run({
                type: "savePromotion",
                promotion: {
                  id: editing?.id || newId("promotion"),
                  code,
                  percent: Number(data.get("percent")),
                  active: data.get("active") === "on",
                },
              });
              notify("Promotion saved.");
              setEditing(null);
              setVersion((v) => v + 1);
            }}
          >
            <Field
              name="code"
              label="Promotion code"
              defaultValue={editing?.code}
              hint="For example, COMMON10."
            />
            <Field
              name="percent"
              label="Percentage off"
              type="number"
              min={1}
              max={90}
              defaultValue={editing?.percent || 10}
            />
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editing?.active ?? true}
              />
              <span>Active in the store</span>
            </label>
          </ActionForm>
          {editing && (
            <button
              type="button"
              className="text-link"
              onClick={() => setEditing(null)}
            >
              Cancel editing
            </button>
          )}
        </section>
      </div>
    </>
  );
}

function Collections() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Collection | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.collections;
  return (
    <>
      <Heading
        title="Homepage collections"
        description="A small, considered edit. Select published objects and give them an order."
      />
      {rows.length > 0 && (
        <div className="admin-collection-list">
          {rows.map((c) => (
            <article key={c.id}>
              <div className="admin-section-heading">
                <div>
                  <h2>{c.title}</h2>
                  <p>{c.productIds.length} selected products</p>
                </div>
                <Status value={c.active ? "active" : "inactive"} />
              </div>
              <div className="admin-collection-thumbs">
                {c.productIds.slice(0, 6).map((id) => {
                  const p = state.products.find((p) => p.id === id);
                  return p ? (
                    <ProductImage key={id} image={p.image} alt={p.name} />
                  ) : null;
                })}
              </div>
              <div className="button-row">
                <button
                  className="button outline"
                  onClick={() => setEditing(c)}
                >
                  Edit collection
                  <Icon name="edit" />
                </button>
                <AsyncButton
                  onClick={async () => {
                    await run({
                      type: "saveCollection",
                      collection: { ...c, active: !c.active },
                    });
                    notify(
                      c.active ? "Collection hidden." : "Collection published.",
                    );
                  }}
                >
                  {c.active ? "Hide from homepage" : "Show on homepage"}
                </AsyncButton>
              </div>
            </article>
          ))}
        </div>
      )}
      {!rows.length && (
        <AdminEmpty
          title="Make an edit of your own."
          description="Select a few published products to bring together on the homepage."
        />
      )}
      <section
        className="admin-form-section admin-collection-editor"
        id="collection-editor"
      >
        <h2>{editing ? "Edit collection" : "Create a collection"}</h2>
        <CollectionEditor
          key={`${editing?.id || "new"}-${version}`}
          collection={editing}
          onSave={async (collection) => {
            await run({ type: "saveCollection", collection });
            notify("Homepage collection saved.");
            setEditing(null);
            setVersion((v) => v + 1);
          }}
        />
        {editing && (
          <button
            className="text-link"
            type="button"
            onClick={() => setEditing(null)}
          >
            Cancel editing
          </button>
        )}
      </section>
    </>
  );
}
function CollectionEditor({
  collection,
  onSave,
}: {
  collection: Collection | null;
  onSave: (c: Collection) => Promise<void>;
}) {
  const { state } = useCommerce();
  const [selected, setSelected] = useState(collection?.productIds || []);
  const [search, setSearch] = useState("");
  const published = state.products.filter((p) => p.status === "published");
  const choices = published.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );
  function move(index: number, delta: number) {
    setSelected((ids) => {
      const next = [...ids];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  }
  return (
    <ActionForm
      submitLabel="Save collection"
      onSubmit={async (data) => {
        if (!selected.length)
          throw new Error("Choose at least one product for this collection.");
        if (selected.some((id) => !published.some((p) => p.id === id)))
          throw new Error(
            "Remove unpublished or archived products before saving.",
          );
        await onSave({
          id: collection?.id || newId("collection"),
          title: text(data, "title"),
          productIds: selected,
          active: data.get("active") === "on",
        });
      }}
    >
      <div className="admin-field-grid">
        <Field
          label="Collection title"
          name="title"
          defaultValue={collection?.title}
        />
        <label className="admin-checkbox">
          <input
            type="checkbox"
            name="active"
            defaultChecked={collection?.active ?? true}
          />
          <span>Show on the homepage</span>
        </label>
      </div>
      <div className="admin-collection-builder">
        <div>
          <h3>Published products</h3>
          <label className="admin-search">
            <span className="sr-only">Find products for the collection</span>
            <Icon name="search" />
            <input
              type="search"
              value={search}
              placeholder="Find a product"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="admin-product-picker">
            {choices.map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(p.id)}
                  onChange={(e) =>
                    setSelected((ids) =>
                      e.target.checked
                        ? [...ids, p.id]
                        : ids.filter((id) => id !== p.id),
                    )
                  }
                />
                <ProductImage image={p.image} alt="" />
                <span>
                  {p.name}
                  <small>{money(p.price)}</small>
                </span>
              </label>
            ))}
            {!choices.length && (
              <p className="admin-muted">
                No published products match this search.
              </p>
            )}
          </div>
        </div>
        <div>
          <h3>
            Display order <span>({selected.length})</span>
          </h3>
          <p className="admin-muted">
            The first object appears first on the homepage.
          </p>
          {selected.length ? (
            <ol className="admin-selected-products">
              {selected.map((id, index) => {
                const p = state.products.find((p) => p.id === id);
                return (
                  <li key={id}>
                    <span>
                      {p?.name || "Unavailable product"}
                      {p?.status !== "published" && (
                        <small className="admin-danger">
                          Remove this unpublished selection.
                        </small>
                      )}
                    </span>
                    <div className="button-row">
                      <button
                        className="icon-button admin-up"
                        type="button"
                        disabled={index === 0}
                        aria-label={`Move ${p?.name || "product"} earlier`}
                        onClick={() => move(index, -1)}
                      >
                        <Icon />
                      </button>
                      <button
                        className="icon-button admin-down"
                        type="button"
                        disabled={index === selected.length - 1}
                        aria-label={`Move ${p?.name || "product"} later`}
                        onClick={() => move(index, 1)}
                      >
                        <Icon />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Remove ${p?.name || "product"} from collection`}
                        onClick={() =>
                          setSelected((ids) => ids.filter((x) => x !== id))
                        }
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="admin-muted admin-selection-empty">
              Choose products from the list to start your edit.
            </p>
          )}
        </div>
      </div>
    </ActionForm>
  );
}

function Metrics() {
  const { state } = useCommerce();
  const [start, setStart] = useState("2026-11-01");
  const [end, setEnd] = useState("2026-11-30");
  const [department, setDepartment] = useState("all");
  const scenario = useScenario();
  const valid = !start || !end || start <= end;
  const paid = useMemo(
    () =>
      scenario === "empty"
        ? []
        : state.orders.filter(
            (o) =>
              ["paid", "refunded"].includes(o.payment) &&
              o.date.slice(0, 10) >= start &&
              o.date.slice(0, 10) <= end,
          ),
    [state.orders, start, end, scenario],
  );
  const captured = paid.reduce((t, o) => t + o.total, 0);
  const refunds = paid.reduce((t, o) => t + o.refunded, 0);
  const low = state.products
    .filter(
      (p) =>
        p.status === "published" &&
        (department === "all" || p.category === department),
    )
    .flatMap((p) =>
      p.variants.filter((v) => v.stock <= 5).map((v) => ({ p, v })),
    );
  const days = [...new Set(paid.map((o) => o.date.slice(0, 10)))]
    .sort()
    .reverse();
  return (
    <>
      <Heading
        title="Store metrics"
        description="A defined view of sandbox sales and the stock that needs attention."
      />
      <div className="admin-metric-filters">
        <label className="field">
          <span>From</span>
          <input
            type="date"
            value={start}
            required
            max={end}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Through</span>
          <input
            type="date"
            value={end}
            required
            min={start}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <span>USD · synthetic demo activity</span>
      </div>
      {!valid ? (
        <Notice tone="error">
          The end date must be on or after the start date.
        </Notice>
      ) : (
        <>
          <dl className="admin-metric-ledger">
            <div>
              <dt>Captured sales</dt>
              <dd>{money(captured)}</dd>
              <p>
                Original totals of paid and refunded orders, including delivery
                and discounts.
              </p>
            </div>
            <div>
              <dt>Completed refunds</dt>
              <dd>−{money(refunds)}</dd>
              <p>
                Confirmed refund amounts. Failed and pending refunds are
                excluded.
              </p>
            </div>
            <div className="admin-net-sales">
              <dt>Net sales</dt>
              <dd>{money(captured - refunds)}</dd>
              <p>Captured sales less completed refunds.</p>
            </div>
            <div>
              <dt>Captured orders</dt>
              <dd>{paid.length}</dd>
              <p>
                One count per captured order, including subsequently refunded
                orders.
              </p>
            </div>
          </dl>
          <section className="admin-section">
            <div className="admin-section-heading">
              <h2>Sales by order date</h2>
              <span>
                {start || "Start"} — {end || "End"}
              </span>
            </div>
            {paid.length ? (
              <Table
                headers={[
                  "Order date",
                  "Captured orders",
                  "Captured",
                  "Refunded",
                  "Net",
                ]}
                label="Sales by original order date"
              >
                {days.map((day) => {
                  const orders = paid.filter((o) => o.date.startsWith(day));
                  const total = orders.reduce((t, o) => t + o.total, 0);
                  const refunded = orders.reduce((t, o) => t + o.refunded, 0);
                  return (
                    <tr key={day}>
                      <td data-label="Order date">{date(`${day}T12:00:00`)}</td>
                      <td data-label="Orders">{orders.length}</td>
                      <td data-label="Captured">{money(total)}</td>
                      <td data-label="Refunded">{money(refunded)}</td>
                      <td data-label="Net">{money(total - refunded)}</td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <AdminEmpty
                title="No captured sales in this period."
                description="Try November 2026 for the seeded fixtures, or complete a sandbox checkout."
              />
            )}
            <p className="admin-footnote">
              Refunds are grouped with the original order date in this frontend
              summary. Pending, failed, and unpaid orders do not count as
              captured sales. No conversion rate is inferred.
            </p>
          </section>
        </>
      )}
      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <h2>Low-stock variants</h2>
            <p>
              Five or fewer available units in the current catalogue.
              Independent of the sales date range.
            </p>
          </div>
          <SelectFilter
            label="Department"
            value={department}
            onChange={setDepartment}
            options={[
              ["all", "All departments"],
              ...state.categories.map(
                (c) => [c.id, c.short] as [string, string],
              ),
            ]}
          />
        </div>
        {low.length ? (
          <Table
            headers={["Product", "SKU / variant", "Available", ""]}
            label="Low stock variants"
          >
            {low.map(({ p, v }) => (
              <tr key={v.id}>
                <td>
                  <Link
                    to={`/admin/products/${p.id}`}
                    className="admin-record-link"
                  >
                    {p.name}
                  </Link>
                </td>
                <td data-label="Variant">
                  {v.sku}
                  <small className="admin-cell-small">
                    {v.color} / {v.size}
                  </small>
                </td>
                <td data-label="Available" className="admin-danger">
                  {v.stock}
                </td>
                <td>
                  <Link
                    to={`/admin/inventory?q=${encodeURIComponent(v.sku)}`}
                    className="text-link"
                  >
                    Adjust
                    <Icon />
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="admin-muted">
            No published variants in this department are at or below five
            available units.
          </p>
        )}
      </section>
    </>
  );
}
