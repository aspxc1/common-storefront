import { useCommerce } from "../lib/commerce";
import { isApiMode } from "../lib/features";
import { useState, useEffect } from "react";
import {
  Heading,
  AsyncButton,
  ScreenBoundary,
  AdminEmpty,
  text,
} from "./admin/shared";
import {
  ActionForm,
  Field,
  Notice,
  Icon,
  ProductImage,
} from "../components/ui";
import { Link, NavLink, Routes, Route } from "react-router-dom";
import { Overview } from "./admin/Overview";
import { Products, Categories } from "./admin/Catalog";
import { ProductEditor } from "./admin/ProductEditor";
import { Inventory } from "./admin/Inventory";
import { Orders, OrderDetail } from "./admin/Orders";
import { Audit } from "./admin/Service";
import "./admin.css";

const navGroups: {
  title: string;
  links: [string, string][];
}[] = [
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
    title: "Orders",
    links: [["orders", "Orders"]],
  },
  {
    title: "Activity",
    links: [["audit", "Activity log"]],
  },
];

export function AdminPages() {
  const { state, run, notify, authReady, login } = useCommerce();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [state.role]);
  if (isApiMode && !authReady) {
    return (
      <div className="wrap admin-entry">
        <Heading
          title="Store management"
          description="Checking your staff session…"
        />
      </div>
    );
  }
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
            {isApiMode ? (
              <>
                {state.role === "customer" && (
                  <Notice tone="warning" title="Signed in as customer">
                    You are currently signed in as{" "}
                    {state.user.username
                      ? `@${state.user.username}`
                      : state.user.name}
                    . Sign in with an administrator account to enter store
                    management.
                  </Notice>
                )}
                <ActionForm
                  submitLabel="Sign in to store management"
                  onSubmit={async (data) => {
                    const user = await login({
                      username: text(data, "username"),
                      password: String(data.get("password") || ""),
                    });
                    if (user.role !== "admin") {
                      throw new Error(
                        "This account does not have administrator access.",
                      );
                    }
                    notify(`Signed in as ${user.name}.`);
                  }}
                >
                  <Field label="Staff username" name="username" type="text" />
                  <Field label="Password" name="password" type="password" />
                </ActionForm>
              </>
            ) : (
              <>
                <Notice title="Frontend demonstration">
                  Use the demo store team role to explore. Changes stay in this
                  browser session.
                </Notice>
                <AsyncButton
                  primary
                  onClick={() => run({ type: "signIn", role: "admin" })}
                >
                  Enter demo store management
                  <Icon />
                </AsyncButton>
              </>
            )}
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
            Store management
            <span>
              {isApiMode ? "Common / store management" : "Common / demo store team"}
            </span>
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
          <span>
            {isApiMode
              ? state.user.username
                ? `@${state.user.username}`
                : state.user.name
              : "Demo store team"}
          </span>
          <span>
            {isApiMode
              ? "Authenticated staff session"
              : "Session changes · no live transactions"}
          </span>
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
            <Route path="audit" element={<Audit />} />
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
