import {
  useEffect,
  useState,
  type ReactNode,
  Component,
  type ErrorInfo,
} from "react";
import {
  HashRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { CommerceProvider, useCommerce } from "./lib/commerce";
import { isApiMode } from "./lib/features";
import { Icon, PageHeading, Notice } from "./components/ui";
import { BagDrawer } from "./components/Bag";
import {
  Home,
  Catalog,
  ProductDetail,
  Saved,
  BagPage,
  About,
  NotFound,
} from "./pages/Shop";
import { Checkout, Payment, Confirmation } from "./pages/Checkout";
import { AuthPage, AccountPages, GuestOrderPage } from "./pages/Account";
import { AdminPages } from "./pages/Admin";

function Header() {
  const { state } = useCommerce();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="announcement">
        <span>Good finds, in good company.</span>
        <Link to="/shop?sort=new">
          Meet your next everyday favorite
          <Icon name="northeast" />
        </Link>
      </div>
      <header className="site-header">
        <div className="header-main wrap">
          <button
            className="icon-button mobile-menu"
            aria-label="Open departments"
            aria-expanded={open}
            aria-controls="department-nav"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
          <Link className="wordmark" to="/home" aria-label="Common home">
            common.
          </Link>
          <form
            className="search-form"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(
                new FormData(e.currentTarget).get("q") || "",
              ).trim();
              navigate(`/shop?q=${encodeURIComponent(q)}`);
            }}
          >
            <label className="sr-only" htmlFor="site-search">
              Search products
            </label>
            <input
              id="site-search"
              name="q"
              type="search"
              placeholder="Find something good"
              maxLength={150}
            />
            <button
              className="icon-button search-submit"
              aria-label="Search products"
            >
              <Icon name="search" />
            </button>
          </form>
          <div className="header-actions">
            <Link
              className="icon-button account-link"
              to={state.role === "guest" ? "/auth/login" : "/account"}
              aria-label="Your account"
            >
              <Icon name="user" />
            </Link>
            <Link
              className="saved-link icon-button"
              to="/saved"
              aria-label={`View saved items, ${state.saved.length} saved`}
            >
              <Icon name="heart" />
            </Link>
            <BagDrawer />
          </div>
        </div>
        <nav
          className={`departments wrap ${open ? "open" : ""}`}
          id="department-nav"
          aria-label="Departments"
        >
          <Link to="/shop">Shop everything</Link>
          {state.categories.map((d) => (
            <Link key={d.id} to={`/shop?category=${d.id}`}>
              {d.label}
            </Link>
          ))}
          <Link className="nav-new" to="/shop?sort=new">
            Fresh arrivals
            <span className="new-dot" />
          </Link>
        </nav>
      </header>
    </>
  );
}
function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top wrap">
        <div>
          <h2>A good place to keep looking.</h2>
          <p>New finds. Different departments. One common thread.</p>
        </div>
        <Link to="/shop" className="button light">
          Explore the store
          <Icon name="northeast" />
        </Link>
      </div>
      <div className="footer-bottom wrap">
        <Link className="footer-brand" to="/home">
          common.
        </Link>
        <div>
          <span>Good things, all together.</span>
          <p>
            {isApiMode
              ? "Fullstack e-commerce sandbox · Accounts, inventory, and orders are persisted."
              : "Frontend demo · Products, prices and policies are illustrative."}
            <br />
            No real products are shipped and no real payments are processed.
          </p>
        </div>
        <div className="footer-links">
          <Link to="/about">About Common</Link>
          <Link to="/account">Your account</Link>
          <Link to="/admin">Store management</Link>
          {!isApiMode && <Link to="/preview">Screens & states</Link>}
        </div>
        <span className="footer-year">© Common 2026</span>
      </div>
    </footer>
  );
}
function RouteFocus() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    const heading = document.querySelector("main h1");
    document.title = heading?.textContent
      ? `${heading.textContent} — Common`
      : "Common — Good things, all together.";
    document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [location.pathname]);
  return null;
}
class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Common interface error", error.message, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <div className="wrap state-page">
        <h1>A little interruption.</h1>
        <p>
          We couldn’t display this screen. Reload Common to continue; your bag
          selections remain in this browser.
        </p>
        <button className="button red" onClick={() => location.reload()}>
          Reload Common
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
const previewGroups = [
  {
    title: "Shopping",
    routes: [
      ["Home", "/home"],
      ["Catalogue", "/shop"],
      ["Product details", "/product/everyday-runner"],
      ["Saved things", "/saved"],
      ["Your bag", "/bag"],
      ["Checkout", "/checkout"],
    ],
  },
  {
    title: "Your account",
    routes: [
      ["Sign in", "/auth/login"],
      ["Register", "/auth/register"],
      ["Recover access", "/auth/recover"],
      ["Reset password", "/auth/reset"],
      ["Verify email", "/auth/verify"],
      ["Overview", "/account"],
      ["Order history", "/account/orders"],
      ["Order detail", "/account/orders/CM-1048"],
      ["Addresses", "/account/addresses"],
      ["Profile", "/account/profile"],
      ["Security", "/account/security"],
      ["Returns", "/account/returns"],
      ["Review a purchase", "/account/review/soft-light"],
      ["Guest order access", "/guest-order"],
    ],
  },
  {
    title: "Store management",
    routes: [
      ["Overview", "/admin"],
      ["Products", "/admin/products"],
      ["New product", "/admin/products/new"],
      ["Edit product", "/admin/products/studio-headphones"],
      ["Departments", "/admin/categories"],
      ["Inventory", "/admin/inventory"],
      ["Orders", "/admin/orders"],
      ["Order inspection", "/admin/orders/CM-1048"],
      ["Returns", "/admin/returns"],
      ["Audit history", "/admin/audit"],
      ["Notifications", "/admin/notifications"],
      ["Reviews", "/admin/reviews"],
      ["Promotions", "/admin/promotions"],
      ["Homepage collections", "/admin/collections"],
      ["Metrics", "/admin/metrics"],
    ],
  },
];
function Preview() {
  const { state, run, notify } = useCommerce();
  const [error, setError] = useState("");
  async function role(role: "customer" | "admin") {
    try {
      await run({ type: "signIn", role });
      notify(`Demo ${role} session ready.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="wrap preview-page">
      <PageHeading
        title="Every part of Common."
        description={
          isApiMode
            ? "A fullstack screen and state index for Common. No real products or payments are processed."
            : "A working screen and state index for building the backend. Use synthetic details only."
        }
      />
      <Notice title={isApiMode ? "Fullstack sandbox" : "Frontend demonstration"}>
        {isApiMode
          ? `This index is a companion for inspecting Common’s screens and states. Current session: ${state.role}. Accounts, inventory, and orders are backed by PostgreSQL; no real products are shipped and no real payments are processed.`
          : `This index is a development companion. Shopping flows don’t expose test controls. Current session: ${state.role}. Fixtures reset on reload; bag selections and favorites stay in this browser.`}
      </Notice>
      <div className="button-row">
        {!isApiMode && (
          <>
            <button className="button red" onClick={() => role("customer")}>
              Use demo customer
              <Icon name="user" />
            </button>
            <button className="button outline" onClick={() => role("admin")}>
              Use demo administrator
              <Icon name="lock" />
            </button>
          </>
        )}
        {(!isApiMode || state.role !== "guest") && (
          <button className="text-link" onClick={() => run({ type: "signOut" })}>
            Sign out
          </button>
        )}
        {!isApiMode && (
          <button
            className="text-link"
            onClick={() =>
              run({ type: "resetDemo" }).then(() =>
                notify("Demo fixtures reset."),
              )
            }
          >
            Reset sample data
          </button>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <section className="preview-group">
        <h2>Common states</h2>
        <p>
          Open a state on the catalogue; the same reusable boundary applies to
          account, admin and checkout data screens.
        </p>
        <div className="preview-links">
          {["loading", "error", "empty", "forbidden", "offline"].map((s) => (
            <Link className="button outline" to={`/shop?state=${s}`} key={s}>
              {s}
              <Icon />
            </Link>
          ))}
        </div>
        {!isApiMode && (
          <>
            <h3>Shopping recovery</h3>
            <p>
              <a className="text-link" href="?fixture=expiry#/payment/CM-EXPIRY">
                Run an 8-second expiry demo
                <Icon />
              </a>{" "}
              — resets the session with the final unit reserved, then releases it
              automatically.
            </p>
            <div className="preview-links">
              {[
                [
                  "Unavailable variant",
                  "/product/everyday-runner?state=out-of-stock",
                ],
                ["Price change", "/bag?state=price-changed"],
                ["Stock change", "/bag?state=stock-changed"],
                ["Bag merge", "/bag?state=merge"],
                ["Concurrent edit", "/bag?state=conflict"],
                ["Expired checkout", "/checkout?state=expired"],
              ].map(([t, p]) => (
                <Link className="text-link" to={p} key={p}>
                  {t}
                  <Icon />
                </Link>
              ))}
            </div>
            <p className="muted">
              For payment states, add an item and complete checkout. The payment
              preview offers successful, declined and processing outcomes; cancel
              and expiry paths keep selections available for review.
            </p>
          </>
        )}
      </section>
      {previewGroups.map((g) => (
        <section className="preview-group" key={g.title}>
          <h2>{g.title}</h2>
          <div className="preview-links">
            {g.routes.map(([t, p]) => (
              <Link key={p} to={p} className="preview-link">
                <span>{t}</span>
                <Icon name="northeast" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
function Content() {
  const location = useLocation();
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary key={location.pathname}>
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/shop" element={<Catalog />} />
            <Route
              path="/product/:id"
              element={<ProductDetail key={location.pathname} />}
            />
            <Route path="/saved" element={<Saved />} />
            <Route path="/bag" element={<BagPage />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/payment/:id" element={<Payment />} />
            <Route path="/confirmation/:id" element={<Confirmation />} />
            <Route
              path="/auth/:mode"
              element={<AuthPage key={location.pathname} />}
            />
            <Route path="/account/*" element={<AccountPages />} />
            <Route path="/guest-order" element={<GuestOrderPage />} />
            <Route path="/admin/*" element={<AdminPages />} />
            <Route path="/preview" element={<Preview />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
      <RouteFocus />
    </>
  );
}
export default function App() {
  return (
    <HashRouter>
      <CommerceProvider>
        <Content />
      </CommerceProvider>
    </HashRouter>
  );
}
