import { useEffect, useState, type CSSProperties } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ApiError,
  fetchProduct,
  fetchProducts,
  type ProductListResponse,
} from "../lib/api";
import { useCommerce, type LoadStatus } from "../lib/commerce";
import { isApiMode, isLive } from "../lib/features";
import type { Product } from "../types";
import {
  Empty,
  Icon,
  money,
  Notice,
  PageHeading,
  ProductImage,
  StateBoundary,
  useScenario,
} from "../components/ui";
import { BagContents } from "../components/Bag";
export function ProductCard({ product: p }: { product: Product }) {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const available = p.variants.some((v) => v.stock > 0);
  async function quick() {
    if (p.sizes) {
      navigate(`/product/${p.id}`);
      return;
    }
    setPending(true);
    try {
      await run({
        type: "bagAdd",
        productId: p.id,
        variantId: p.variants.find((v) => v.stock > 0)!.id,
        qty: 1,
      });
      notify("A good find, added to your bag.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <article className="product-card">
      <div className="product-visual">
        <Link to={`/product/${p.id}`} aria-label={`View ${p.name}`}>
          <ProductImage image={p.image} alt={p.alt} />
        </Link>
        {p.badge && (
          <span
            className={`product-badge ${p.badge === "Just landed" ? "red-badge" : ""}`}
          >
            {available ? p.badge : "Out of stock"}
          </span>
        )}
        <button
          className="save-button icon-button"
          aria-label={`${state.saved.includes(p.id) ? "Unsave" : "Save"} ${p.name}`}
          aria-pressed={state.saved.includes(p.id)}
          onClick={() =>
            run({ type: "saveToggle", id: p.id }).catch((e) =>
              notify(e.message),
            )
          }
        >
          <Icon name="heart" />
        </button>
        <button
          className="quick-add"
          disabled={!available || pending}
          onClick={quick}
        >
          {pending
            ? "Adding…"
            : !available
              ? "Out of stock"
              : p.sizes
                ? "Choose your size"
                : "Add to bag"}
          <Icon name="plus" />
        </button>
      </div>
      <div className="product-meta">
        <p className="product-brand">{p.brand}</p>
        <div className="product-title-row">
          <h3>
            <Link to={`/product/${p.id}`}>{p.name}</Link>
          </h3>
          <span className="product-price">{money(p.price)}</span>
        </div>
        <div className="product-colors">
          {p.colors.map(([name, color]) => (
            <span
              className="color-dot"
              style={{ "--swatch": color } as CSSProperties}
              title={name}
              key={name}
            />
          ))}
          <span className="color-note">{p.colors[0]?.[0]}</span>
        </div>
      </div>
    </article>
  );
}
export function Home() {
  const { state, catalogStatus, catalogError, reloadCatalog } = useCommerce();
  const [category, setCategory] = useState("All");
  const collection = state.collections.find((c) => c.active);
  const products = state.products
    .filter(
      (p) =>
        p.status === "published" &&
        (category === "All"
          ? !collection || collection.productIds.includes(p.id)
          : p.category === category),
    )
    .slice(0, 4);
  return (
    <div className="wrap">
      <section className="home-hero">
        <div className="hero-copy">
          <h1>
            Good things.
            <br />
            All together.
          </h1>
          <p>
            For your home. For your wardrobe.
            <br />
            For whatever the day has in store.
          </p>
          <Link to="/shop" className="button red">
            Find your next favorite
            <Icon />
          </Link>
        </div>
        <div className="hero-image">
          <img
            src="/assets/common-still-life.png"
            alt="A collection of colorful everyday objects, from a red lamp to green headphones"
            fetchPriority="high"
          />
          <Link to="/shop?sort=new" className="hero-caption">
            <div>
              <strong>The everyday edit</strong>
              <span>A little of everything. All good.</span>
            </div>
            <Icon name="northeast" />
          </Link>
        </div>
      </section>
      <nav className="department-rail" aria-label="Explore departments">
        {state.categories.map((d) => (
          <Link to={`/shop?category=${d.id}`} key={d.id}>
            <span className="dept-symbol">
              <Icon name={d.icon} />
            </span>
            <span className="dept-title">
              {d.label}
              <span className="dept-sub">{d.sub}</span>
            </span>
            <span className="rail-arrow">
              <Icon name="northeast" />
            </span>
          </Link>
        ))}
      </nav>
      <section className="section">
        <div className="section-head">
          <div>
            <h2>{collection?.title || "A few current favorites."}</h2>
            <p>Different departments. The same good taste.</p>
          </div>
          <Link className="text-link" to="/shop">
            Shop the edit
            <Icon name="northeast" />
          </Link>
        </div>
        <div className="collection-controls">
          <div className="tabs" aria-label="Filter favorites">
            {[{ id: "All", short: "All good things" }, ...state.categories].map(
              (d) => (
                <button
                  key={d.id}
                  className={`tab ${category === d.id ? "active" : ""}`}
                  aria-pressed={category === d.id}
                  onClick={() => setCategory(d.id)}
                >
                  {d.short}
                </button>
              ),
            )}
          </div>
        </div>
        <StateBoundary
          status={catalogStatus}
          errorMessage={catalogError}
          onRetry={reloadCatalog}
        >
          <div className="products-grid">
            {products.map((p) => (
              <ProductCard product={p} key={p.id} />
            ))}
          </div>
        </StateBoundary>
      </section>
      <section className="home-editorial">
        <Link
          to="/shop?category=Clothing"
          className="editorial-image"
          aria-label="Explore clothing and accessories"
        >
          <img
            src="/assets/sneaker.jpg"
            alt="An expressive red and white everyday sneaker"
            loading="lazy"
          />
        </Link>
        <div className="editorial-copy">
          <h2>
            A little color.
            <br />A different pace.
          </h2>
          <p>
            Easy layers, everyday companions, and a few things to take the long
            way home in.
          </p>
          <Link className="button" to="/shop?category=Clothing">
            Explore off-duty essentials
            <Icon />
          </Link>
        </div>
      </section>
      <section className="brand-statement">
        <h2>
          Many departments.
          <br />
          One common thread.
        </h2>
        <p>
          Good design belongs in the everyday. Clothing, home, tech, and the
          little things, all in one place.
        </p>
        <Link className="text-link" to="/about">
          A little about Common
          <Icon name="northeast" />
        </Link>
      </section>
    </div>
  );
}
export function Catalog() {
  const { state } = useCommerce();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(false);
  const category = params.get("category") || "All";
  const q = params.get("q") || "";
  const sort = params.get("sort") || "featured";
  const price = params.get("price") || "all";
  const stock = params.get("stock") === "available";
  const size = params.get("size") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [apiResult, setApiResult] = useState<ProductListResponse | null>(null);
  const [apiStatus, setApiStatus] = useState<LoadStatus>(
    isApiMode ? "loading" : "ready",
  );
  const [apiError, setApiError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!isApiMode) return;
    let cancelled = false;
    setApiStatus("loading");
    setApiError("");
    fetchProducts({
      q,
      category,
      price,
      size,
      stock: stock ? "available" : "all",
      sort,
      page,
    })
      .then((res) => {
        if (cancelled) return;
        setApiResult(res);
        setApiStatus("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setApiStatus("error");
        setApiError(
          err instanceof Error ? err.message : "Could not load products.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [q, category, price, size, stock, sort, page, retryTick]);

  const change = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(name, value) : next.delete(name);
    next.delete("page");
    setParams(next);
  };
  const localProducts = isApiMode
    ? []
    : state.products.filter(
        (p) =>
          p.status === "published" &&
          (category === "All" || p.category === category) &&
          (!q ||
            `${p.name} ${p.brand} ${p.description}`
              .toLowerCase()
              .includes(q.toLowerCase())) &&
          (!stock || p.variants.some((v) => v.stock > 0)) &&
          (!size || p.variants.some((v) => v.size === size && v.stock > 0)) &&
          (price === "all" ||
            (price === "under50"
              ? p.price < 5000
              : price === "50to100"
                ? p.price >= 5000 && p.price <= 10000
                : p.price > 10000)),
      );
  if (!isApiMode && sort === "price-low")
    localProducts.sort((a, b) => a.price - b.price);
  if (!isApiMode && sort === "price-high")
    localProducts.sort((a, b) => b.price - a.price);
  if (!isApiMode && sort === "new")
    localProducts.sort((a, b) => b.new - a.new);

  const totalCount = isApiMode ? (apiResult?.total ?? 0) : localProducts.length;
  const pages = isApiMode
    ? (apiResult?.pages ?? 1)
    : Math.max(1, Math.ceil(localProducts.length / 6));
  const current = isApiMode
    ? (apiResult?.page ?? 1)
    : Math.min(page, pages);
  const pageItems = isApiMode
    ? (apiResult?.items ?? [])
    : localProducts.slice((current - 1) * 6, current * 6);
  const sizeOptions = isApiMode
    ? (apiResult?.availableSizes ?? [])
    : Array.from(
        new Set(
          state.products
            .filter((p) => p.category === category)
            .flatMap((p) => p.sizes || []),
        ),
      );
  return (
    <div className="wrap">
      <PageHeading
        title={
          q
            ? `Results for “${q}”`
            : state.categories.find((d) => d.id === category)?.label ||
              "All good things."
        }
        description={
          q
            ? "A closer look at what you’re looking for."
            : "For every part of your day. Explore all the departments, in one good place."
        }
      />
      <StateBoundary
        emptyTitle="No finds this time."
        status={isApiMode ? apiStatus : "ready"}
        errorMessage={apiError}
        onRetry={() => setRetryTick((n) => n + 1)}
      >
        <div className="catalog-layout">
          <aside
            className={`filter-sidebar ${filters ? "filters-open" : ""}`}
            id="catalog-filters"
            aria-label="Product filters"
          >
            <div className="filter-group">
              <h2>Departments</h2>
              {[
                { id: "All", label: "Shop everything" },
                ...state.categories,
              ].map((d) => (
                <button
                  className={`category-filter ${category === d.id ? "active" : ""}`}
                  key={d.id}
                  aria-pressed={category === d.id}
                  onClick={() => change("category", d.id)}
                >
                  {d.label}
                  <span>
                    {isApiMode
                      ? (apiResult?.categoryCounts[d.id] ?? 0)
                      : state.products.filter(
                          (p) =>
                            p.status === "published" &&
                            (d.id === "All" || p.category === d.id),
                        ).length}
                  </span>
                </button>
              ))}
            </div>
            <fieldset className="filter-group">
              <legend>Price range</legend>
              {[
                ["all", "All prices"],
                ["under50", "Under $50"],
                ["50to100", "$50 – $100"],
                ["over100", "Over $100"],
              ].map(([v, t]) => (
                <label key={v}>
                  <input
                    name="price"
                    type="radio"
                    checked={price === v}
                    onChange={() => change("price", v)}
                  />
                  {t}
                </label>
              ))}
            </fieldset>
            <fieldset className="filter-group">
              <legend>Availability</legend>
              <label>
                <input
                  type="checkbox"
                  checked={stock}
                  onChange={() => change("stock", stock ? "" : "available")}
                />
                In stock only
              </label>
            </fieldset>
            {category === "Clothing" && (
              <label className="field">
                Size
                <select
                  value={size}
                  onChange={(e) => change("size", e.target.value)}
                >
                  <option value="">All sizes</option>
                  {sizeOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            <button className="text-link" onClick={() => setParams({})}>
              Clear filters
            </button>
          </aside>
          <div className="catalog-main">
            <div className="catalog-top">
              <button
                className="filter-mobile-toggle"
                aria-expanded={filters}
                aria-controls="catalog-filters"
                onClick={() => setFilters(!filters)}
              >
                <Icon name="filter" />
                Filters
              </button>
              <span className="result-description">
                {totalCount} good {totalCount === 1 ? "find" : "finds"}
              </span>
              <label>
                Sort by{" "}
                <select
                  aria-label="Sort products"
                  value={sort}
                  onChange={(e) => change("sort", e.target.value)}
                >
                  <option value="featured">Featured</option>
                  <option value="new">Newest arrivals</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                </select>
              </label>
            </div>
            <div className="products-grid">
              {pageItems.length ? (
                pageItems.map((p) => <ProductCard key={p.id} product={p} />)
              ) : (
                <Empty
                  title="No finds this time."
                  description="Try another search or give the filters a little more room."
                />
              )}
            </div>
            {pages > 1 && (
              <nav className="pagination" aria-label="Product pages">
                {Array.from({ length: pages }, (_, i) => (
                  <button
                    className={`button ${current === i + 1 ? "red" : "outline"}`}
                    aria-current={current === i + 1 ? "page" : undefined}
                    key={i}
                    onClick={() => {
                      params.set("page", String(i + 1));
                      setParams(params);
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </nav>
            )}
          </div>
        </div>
      </StateBoundary>
    </div>
  );
}
export function ProductDetail() {
  const { id } = useParams();
  const { state, run, notify } = useCommerce();
  const scenario = useScenario();
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [remoteProduct, setRemoteProduct] = useState<Product | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>(
    isApiMode ? "loading" : "ready",
  );
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!isApiMode || !id) return;
    let cancelled = false;
    setLoadStatus("loading");
    setLoadError("");
    setNotFound(false);
    fetchProduct(id)
      .then((res) => {
        if (cancelled) return;
        setRemoteProduct(res.product);
        setLoadStatus("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setRemoteProduct(null);
          setNotFound(true);
          setLoadStatus("ready");
          return;
        }
        setLoadStatus("error");
        setLoadError(
          err instanceof Error ? err.message : "Could not load this product.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [id, retryTick]);

  if (isApiMode && loadStatus !== "ready") {
    return (
      <div className="wrap product-page">
        <StateBoundary
          status={loadStatus}
          errorMessage={loadError}
          onRetry={() => setRetryTick((n) => n + 1)}
        >
          <></>
        </StateBoundary>
      </div>
    );
  }

  const p = isApiMode
    ? notFound
      ? undefined
      : (remoteProduct ?? undefined)
    : state.products.find((p) => p.id === id && p.status === "published");
  if (!p) return <NotFound />;
  const selectedColor = color || p.colors[0]?.[0];
  const v = p.variants.find(
    (v) => v.color === selectedColor && (!p.sizes || v.size === size),
  );
  const stock = scenario === "out-of-stock" ? 0 : v?.stock;
  const reviews = state.reviews.filter(
    (r) => r.productId === p.id && r.status === "published",
  );
  async function add() {
    if (!p || !v) return;
    setPending(true);
    setError("");
    try {
      await run({ type: "bagAdd", productId: p.id, variantId: v.id, qty });
      notify("A good find, added to your bag.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="wrap product-page">
      <div className="breadcrumbs">
        <Link to="/home">Home</Link>
        <span>/</span>
        <Link to={`/shop?category=${p.category}`}>{p.category}</Link>
        <span>/</span>
        <span>{p.name}</span>
      </div>
      <StateBoundary>
        <section className="product-layout">
          <div className="product-gallery">
            <ProductImage
              className="product-main-photo"
              image={p.image}
              alt={p.alt}
            />
            <div className="gallery-note">
              <span>A closer look at your next good find.</span>
              <span>1 / 1</span>
            </div>
          </div>
          <div className="product-info">
            <p className="product-brand">{p.brand}</p>
            <h1>{p.name}</h1>
            <p className="detail-price">{money(v?.price ?? p.price)}</p>
            <p className="detail-description">{p.description}</p>
            <p className="variant-label">
              Color <span>{selectedColor}</span>
            </p>
            <div className="swatches" aria-label="Choose color">
              {p.colors.map(([name, hex]) => (
                <button
                  className={`swatch-button ${selectedColor === name ? "selected" : ""}`}
                  style={{ "--swatch": hex } as CSSProperties}
                  aria-label={name}
                  aria-pressed={selectedColor === name}
                  key={name}
                  onClick={() => {
                    setColor(name);
                    setQty(1);
                  }}
                />
              ))}
            </div>
            {p.sizes && (
              <>
                <p className="variant-label">
                  Size <span>{size || "Choose your size"}</span>
                </p>
                <div className="sizes" aria-label="Choose size">
                  {p.sizes.map((s) => {
                    const available = p.variants.some(
                      (v) =>
                        v.color === selectedColor &&
                        v.size === s &&
                        v.stock > 0,
                    );
                    return (
                      <button
                        key={s}
                        className={`size-button ${size === s ? "selected" : ""}`}
                        disabled={!available}
                        aria-pressed={size === s}
                        aria-label={`${s}${available ? "" : " unavailable"}`}
                        onClick={() => {
                          setSize(s);
                          setQty(1);
                        }}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {v && (
              <p className="availability">
                {stock === 0
                  ? "Currently out of stock"
                  : stock && stock < 5
                    ? `Only ${stock} left in this variant`
                    : "Available for your everyday"}
              </p>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="add-actions">
              <div className="quantity-control">
                <button
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  onClick={() => setQty(qty - 1)}
                >
                  <Icon name="minus" />
                </button>
                <output aria-label="Quantity">{qty}</output>
                <button
                  aria-label="Increase quantity"
                  disabled={qty >= Math.min(stock || 0, 9)}
                  onClick={() => setQty(qty + 1)}
                >
                  <Icon name="plus" />
                </button>
              </div>
              <button
                className="button red"
                disabled={!v || !stock || pending}
                onClick={add}
              >
                {pending
                  ? "Adding…"
                  : !v
                    ? "Choose a size"
                    : !stock
                      ? "Out of stock"
                      : "Add to bag"}
                <Icon name="bag" />
              </button>
            </div>
            <button
              className="detail-save"
              aria-pressed={state.saved.includes(p.id)}
              onClick={() => run({ type: "saveToggle", id: p.id })}
            >
              <Icon name="heart" />
              {state.saved.includes(p.id)
                ? "Saved to your favorites"
                : "Save for another day"}
            </button>
            <div className="detail-facts">
              <div>
                <Icon name="truck" />
                <div>
                  Delivery, considered
                  <span>
                    {isApiMode
                      ? "Standard delivery $5 (free from $100)"
                      : "Sample shipping from $5"}
                  </span>
                </div>
              </div>
              <div>
                <Icon name="return" />
                <div>
                  A little peace of mind
                  <span>
                    {isApiMode
                      ? "Sandbox store policy"
                      : "Illustrative 30-day returns"}
                  </span>
                </div>
              </div>
            </div>
            <details open>
              <summary>The details</summary>
              <p>{p.details}</p>
            </details>
            <details>
              <summary>Delivery & returns</summary>
              <p>
                Standard delivery is $5, free from $100. Common is a fullstack
                sandbox — no real goods are shipped and no real payments are
                processed.
              </p>
            </details>
            <p className="detail-demo-note">
              Fullstack sandbox · No real products are shipped and no real
              payments are processed.
            </p>
          </div>
        </section>
        {isLive("reviews") && (
          <section className="section review-section">
            <div className="section-head">
              <div>
                <h2>Good things, shared.</h2>
                <p>Thoughts from the Common community. Illustrative reviews.</p>
              </div>
              <Link className="text-link" to={`/account/review/${p.id}`}>
                Write a review
                <Icon />
              </Link>
            </div>
            {reviews.length ? (
              reviews.map((r) => (
                <article key={r.id} className="review">
                  <span
                    aria-label={`${r.rating} out of 5 stars`}
                    className="review-stars"
                  >
                    {Array.from({ length: r.rating }, (_, i) => (
                      <Icon name="star" key={i} />
                    ))}
                  </span>
                  <h3>{r.title}</h3>
                  <p>{r.body}</p>
                  <small>Verified demo purchase</small>
                </article>
              ))
            ) : (
              <p className="muted">
                No published reviews yet. Be the first to share a thought after
                your purchase.
              </p>
            )}
          </section>
        )}
        <section className="section">
          <div className="section-head">
            <h2>Good company for your find.</h2>
            <Link to="/shop" className="text-link">
              Keep looking
              <Icon />
            </Link>
          </div>
          <div className="products-grid">
            {state.products
              .filter((x) => x.id !== p.id && x.status === "published")
              .slice(0, 4)
              .map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
          </div>
        </section>
      </StateBoundary>
    </div>
  );
}
export function Saved() {
  const { state } = useCommerce();
  const products = state.products.filter((p) => state.saved.includes(p.id));
  return (
    <div className="wrap saved-page">
      <PageHeading
        title="Good things, saved."
        description="A little collection of things you want to come back to."
      />
      <StateBoundary>
        <div className="products-grid">
          {products.length ? (
            products.map((p) => (
              <div key={p.id}>
                {p.status !== "published" && (
                  <Notice tone="warning">
                    This product is no longer available.
                  </Notice>
                )}
                <ProductCard product={p} />
              </div>
            ))
          ) : (
            <Empty
              title="Something will catch your eye."
              description="Tap the heart on a product to keep it here for another day."
              icon="heart"
            />
          )}
        </div>
      </StateBoundary>
    </div>
  );
}
export function BagPage() {
  const { state, run } = useCommerce();
  const scenario = useScenario();
  const [error, setError] = useState("");
  const [merged, setMerged] = useState(false);
  return (
    <div className="wrap narrow-page">
      <PageHeading
        title="Your good finds."
        description="A little of everything you’re taking home."
      />
      <StateBoundary>
        {scenario === "price-changed" && (
          <Notice tone="warning" title="A price has changed.">
            Review the current prices below before continuing. Your final total
            is confirmed at checkout.
          </Notice>
        )}
        {scenario === "stock-changed" && (
          <Notice tone="warning" title="Availability has changed.">
            Remove an unavailable selection or choose a different quantity
            before checkout.
          </Notice>
        )}
        {scenario === "conflict" && (
          <Notice tone="warning" title="Your bag changed in another tab.">
            <Link to="/bag" className="text-link">
              Load the latest bag
            </Link>
          </Notice>
        )}
        {!isApiMode && (scenario === "merge" || state.role === "customer") && !merged && (
          <Notice title="Make room for your saved bag.">
            Your account demo has one saved item.{" "}
            <button
              className="text-link"
              onClick={async () => {
                try {
                  await run({ type: "bagMerge", strategy: "merge" });
                  setMerged(true);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Merge saved bag
            </button>{" "}
            <button className="text-link" onClick={() => setMerged(true)}>
              Keep this bag
            </button>
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <BagContents />
      </StateBoundary>
    </div>
  );
}
export function NotFound() {
  return (
    <div className="wrap">
      <Empty
        title="That find has wandered off."
        description="We couldn’t find this page. There are good things just around the corner."
        icon="search"
      />
    </div>
  );
}
export function About() {
  return (
    <article className="about-page wrap">
      <h1>
        Good things.
        <br />
        One Common place.
      </h1>
      <p>
        Common is a multi-category department-store concept. Clothing, home,
        tech and everyday essentials belong to one considered shopping
        experience.
      </p>
      <h2>
        {isApiMode ? "A fullstack storefront sandbox." : "A concept you can try."}
      </h2>
      <p>
        {isApiMode
          ? "Common is a fullstack e-commerce project backed by Express, Drizzle ORM, and PostgreSQL. Accounts, inventory holds, orders, and fulfillment updates are persisted on the server, while payments run through a sandbox simulator — no real products are shipped and no real payments are processed."
          : "This frontend demonstrates shopping, accounts and store management with synthetic data. No real account, payment, shipment or message is created. Enter sample information only. Passwords and contact details are not saved to browser storage."}
      </p>
      <div className="button-row">
        <Link to="/shop" className="button red">
          Explore the store
          <Icon />
        </Link>
        {!isApiMode && (
          <Link to="/preview" className="button outline">
            Explore screens & states
            <Icon />
          </Link>
        )}
      </div>
    </article>
  );
}
