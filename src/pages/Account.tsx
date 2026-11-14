import { useState, type ReactNode } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useCommerce } from "../lib/commerce";
import {
  ActionForm,
  ConfirmButton,
  Empty,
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
import type { Address, Order, ReturnRequest } from "../types";
import "./account.css";

const value = (data: FormData, key: string) =>
  String(data.get(key) || "").trim();
const pause = () =>
  new Promise<void>((resolve) => window.setTimeout(resolve, 300));
const safeNext = (next: string | null) =>
  next &&
  /^\/(?!\/)/.test(next) &&
  !/[\\\u0000-\u001f]/.test(next) &&
  (!next.startsWith("/auth") || next.split("?")[0] === "/auth/verify")
    ? next
    : "/account";
const demoEmail = "avery@example.test";

function AsyncAction({
  children,
  onClick,
  className = "button outline",
  pendingLabel = "Working…",
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => Promise<void>;
  className?: string;
  pendingLabel?: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="account-action">
      <button
        className={className}
        type="button"
        disabled={disabled || pending}
        onClick={async () => {
          setPending(true);
          setError("");
          try {
            await onClick();
          } catch (error) {
            setError(
              error instanceof Error ? error.message : "Please try again.",
            );
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? pendingLabel : children}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

function PasswordFields({ current = false }: { current?: boolean }) {
  return (
    <>
      {current && (
        <Field
          label="Current demo password"
          name="currentPassword"
          type="password"
          hint="Use any test password. This preview does not authenticate credentials."
        />
      )}
      <Field
        label="New demo password"
        name="password"
        type="password"
        pattern=".{8,}"
        hint="At least 8 characters. Use a made-up password for this preview."
      />
      <Field label="Confirm new password" name="confirmation" type="password" />
    </>
  );
}
function checkPasswords(data: FormData) {
  if (value(data, "password").length < 8)
    throw new Error("Use at least 8 characters for your demo password.");
  if (value(data, "password") !== value(data, "confirmation"))
    throw new Error("Your passwords do not match. Please enter them again.");
}

export function AuthPage() {
  const { mode = "login" } = useParams();
  const [params] = useSearchParams();
  return (
    <StateBoundary>
      <AuthScreen key={mode} mode={mode} next={safeNext(params.get("next"))} />
    </StateBoundary>
  );
}
function AuthScreen({ mode, next }: { mode: string; next: string }) {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const scenario = useScenario();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState(false);
  const [params] = useSearchParams();
  const suffix = `?next=${encodeURIComponent(next)}`;
  const expired = scenario === "expired" || params.get("token") === "expired";
  const invalid = scenario === "invalid" || params.get("token") === "invalid";
  const used = scenario === "used" || params.get("token") === "used";
  const titles: Record<string, string> = {
    login: "Good to see you.",
    register: "Make yourself at home.",
    recover: "Let’s get you back in.",
    reset: "A fresh start.",
    verify: "One last thing.",
  };
  if (!titles[mode])
    return (
      <div className="wrap account-page">
        <Empty
          title="This page isn’t here."
          description="Return to sign in to continue."
          to="/auth/login"
          action="Go to sign in"
          icon="user"
        />
      </div>
    );
  const signIn = async (name?: string, address?: string) => {
    await run({ type: "signIn", role: "customer", name, email: address });
    navigate(next, { replace: true });
    notify("You’re signed in to the demo account.");
  };
  return (
    <div className="wrap auth-page">
      <div className="auth-intro">
        <Link className="text-link" to="/shop">
          Back to the store
        </Link>
        <h1>{titles[mode]}</h1>
        <p>
          {mode === "register"
            ? "Keep your good finds, delivery details and orders together."
            : mode === "login"
              ? "Your orders, your favorites, your little corner of Common."
              : mode === "verify"
                ? "Confirm your email to finish setting up your account."
                : "A few simple steps, then back to the good things."}
        </p>
        <div className="auth-demo-note">
          <Icon name="lock" />
          <p>
            This is a frontend preview. Use synthetic details only. Sign-in,
            emails and password changes are simulated; passwords are never
            saved.
          </p>
        </div>
        <Link className="text-link" to="/guest-order">
          Looking for a guest order?
          <Icon />
        </Link>
      </div>
      <div className="auth-content">
        {scenario === "session-expired" && (
          <Notice tone="warning">
            Your demo session ended. Sign in to return to where you left off.
          </Notice>
        )}
        {mode === "login" && (
          <>
            <h2>Sign in</h2>
            <ActionForm
              submitLabel="Sign in"
              onSubmit={async (data) => {
                if (value(data, "password").length < 8)
                  throw new Error(
                    "Enter a demo password of at least 8 characters, or use the demo account below.",
                  );
                await signIn(undefined, value(data, "email"));
              }}
            >
              <Field label="Email address" name="email" type="email" />
              <Field
                label="Demo password"
                name="password"
                type="password"
                pattern=".{8,}"
              />
              <Link
                className="text-link auth-recover"
                to={`/auth/recover${suffix}`}
              >
                Forgot your password?
              </Link>
            </ActionForm>
            <div className="auth-divider">
              <span>Or take a look around</span>
            </div>
            <AsyncAction
              className="button outline auth-demo-button"
              onClick={() => signIn("Avery Morgan", demoEmail)}
            >
              Use demo customer account
              <Icon name="arrow" />
            </AsyncAction>
            <p className="auth-switch">
              New to Common?{" "}
              <Link className="text-link" to={`/auth/register${suffix}`}>
                Create an account
              </Link>
            </p>
          </>
        )}
        {mode === "register" && (
          <>
            <h2>Create an account</h2>
            <ActionForm
              submitLabel="Create demo account"
              onSubmit={async (data) => {
                checkPasswords(data);
                if (!data.get("agreement"))
                  throw new Error(
                    "Please acknowledge the preview before continuing.",
                  );
                await signIn(value(data, "name"), value(data, "email"));
              }}
            >
              <Field label="Full name" name="name" />
              <Field label="Email address" name="email" type="email" />
              <PasswordFields />
              <label className="account-check">
                <input type="checkbox" name="agreement" required />
                <span>I’m using made-up details in this frontend preview.</span>
              </label>
            </ActionForm>
            <p className="auth-switch">
              Already at home here?{" "}
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Sign in
              </Link>
            </p>
          </>
        )}
        {mode === "recover" &&
          (done ? (
            <>
              <div className="account-success-symbol">
                <Icon name="mail" />
              </div>
              <h2>Check your inbox.</h2>
              <p>
                If an account exists for {email}, a recovery link would be sent.
                No email leaves this preview.
              </p>
              <Notice title="Preview recovery link">
                The link below simulates a valid, one-use recovery email.
              </Notice>
              <Link
                className="button red"
                to={`/auth/reset?token=demo-reset&next=${encodeURIComponent(next)}`}
              >
                Open demo recovery link
                <Icon />
              </Link>
              <AsyncAction
                onClick={async () => {
                  await pause();
                  setResent(true);
                }}
              >
                {resent ? "Demo link resent" : "Resend recovery link"}
              </AsyncAction>
              {resent && (
                <Notice tone="success">
                  A new recovery message was simulated.
                </Notice>
              )}
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Back to sign in
              </Link>
            </>
          ) : (
            <>
              <h2>Reset your password</h2>
              <p>Enter your email and we’ll show the next step.</p>
              <ActionForm
                submitLabel="Send recovery link"
                onSubmit={async (data) => {
                  await pause();
                  setEmail(value(data, "email"));
                  setDone(true);
                }}
              >
                <Field label="Email address" name="email" type="email" />
              </ActionForm>
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Back to sign in
              </Link>
            </>
          ))}
        {mode === "reset" &&
          (expired || invalid || used ? (
            <>
              <h2>
                {used
                  ? "This link was already used."
                  : expired
                    ? "This link has expired."
                    : "This link isn’t valid."}
              </h2>
              <Notice tone="warning">
                Request a new recovery link to choose a password.
              </Notice>
              <Link className="button red" to={`/auth/recover${suffix}`}>
                Get a new link
                <Icon />
              </Link>
            </>
          ) : done ? (
            <>
              <div className="account-success-symbol">
                <Icon name="check" />
              </div>
              <h2>Your reset is complete.</h2>
              <p>
                The password change and session sign-out were simulated. No
                password was stored. This demo link is now used.
              </p>
              <Link className="button red" to={`/auth/login${suffix}`}>
                Return to sign in
                <Icon />
              </Link>
            </>
          ) : (
            <>
              <h2>Choose a new password</h2>
              <p>
                This demo recovery link can be used once while this screen is
                open.
              </p>
              <ActionForm
                submitLabel="Reset demo password"
                onSubmit={async (data) => {
                  checkPasswords(data);
                  await pause();
                  await run({ type: "signOut" });
                  setDone(true);
                }}
              >
                <PasswordFields />
              </ActionForm>
            </>
          ))}
        {mode === "verify" &&
          (expired || invalid || used ? (
            <>
              <h2>
                {used
                  ? "This link was already used."
                  : expired
                    ? "A new link is needed."
                    : "This link isn’t valid."}
              </h2>
              <Notice tone="warning">
                The verification link{" "}
                {used
                  ? "has already been used"
                  : expired
                    ? "has expired"
                    : "couldn’t be recognized"}
                . Request a fresh one below.
              </Notice>
              <Link className="button red" to={`/auth/verify${suffix}`}>
                Get a fresh demo link
                <Icon />
              </Link>
            </>
          ) : done || state.user.verified ? (
            <>
              <div className="account-success-symbol">
                <Icon name="check" />
              </div>
              <h2>Email confirmed.</h2>
              <p>Your demo email is verified. You’re all set to continue.</p>
              <Link className="button red" to={next}>
                Continue
                <Icon />
              </Link>
            </>
          ) : (
            <>
              <h2>Verify your email</h2>
              <p>
                A verification link would be sent to{" "}
                <strong>{state.user.email || "your email address"}</strong>. No
                message is sent in this preview.
              </p>
              {state.role === "guest" ? (
                <Notice>
                  Please{" "}
                  <Link
                    className="text-link"
                    to="/auth/login?next=%2Fauth%2Fverify"
                  >
                    sign in
                  </Link>{" "}
                  to verify your demo email.
                </Notice>
              ) : (
                <AsyncAction
                  className="button red"
                  onClick={async () => {
                    await run({ type: "verifyEmail" });
                    setDone(true);
                  }}
                >
                  Open demo verification link
                  <Icon name="check" />
                </AsyncAction>
              )}
              <AsyncAction
                onClick={async () => {
                  await pause();
                  setResent(true);
                }}
              >
                {resent ? "Demo link resent" : "Resend verification email"}
              </AsyncAction>
              {resent && (
                <Notice tone="success">
                  A fresh verification email was simulated. No message was sent.
                </Notice>
              )}
            </>
          ))}
      </div>
    </div>
  );
}

const accountLinks = [
  ["/account", "Overview"],
  ["/account/orders", "Orders"],
  ["/account/profile", "Your details"],
  ["/account/addresses", "Addresses"],
  ["/account/security", "Sign-in & security"],
  ["/account/returns", "Returns & cancellations"],
  ["/saved", "Saved things"],
];
export function AccountPages() {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const location = useLocation();
  if (state.role === "guest")
    return (
      <div className="wrap account-page">
        <Empty
          title="A little space of your own."
          description="Sign in to see your orders, manage delivery addresses and keep your good finds together."
          to={`/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`}
          action="Sign in to your account"
          icon="user"
        />
        <p className="account-guest-note">
          Placed an order without an account?{" "}
          <Link className="text-link" to="/guest-order">
            Find your guest order
          </Link>
        </p>
      </div>
    );
  return (
    <div className="wrap account-page">
      <PageHeading
        title="Your account"
        description="The good things, all in one place."
      />
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-identity">
            <Icon name="user" />
            <div>
              <strong>{state.user.name}</strong>
              <span>{state.user.email}</span>
            </div>
          </div>
          <nav aria-label="Account">
            {accountLinks.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/account"}>
                {label}
                <Icon />
              </NavLink>
            ))}
          </nav>
          <AsyncAction
            className="account-signout"
            onClick={async () => {
              await run({ type: "signOut" });
              notify("You’ve signed out. Your browser bag is still here.");
              navigate("/home");
            }}
          >
            Sign out
            <Icon name="arrow" />
          </AsyncAction>
          <p className="account-private-note">
            Synthetic demo account.
            <br />
            Details stay in this session.
          </p>
        </aside>
        <div className="account-main">
          <StateBoundary>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="orders" element={<OrderList />} />
              <Route path="orders/:id" element={<OrderDetails />} />
              <Route path="profile" element={<Profile />} />
              <Route path="addresses" element={<Addresses />} />
              <Route path="security" element={<Security />} />
              <Route path="returns" element={<Returns />} />
              <Route path="review/:productId" element={<ReviewPage />} />
              <Route
                path="*"
                element={
                  <Empty
                    title="This account page isn’t here."
                    description="Return to your account overview to find what you need."
                    to="/account"
                    action="Account overview"
                  />
                }
              />
            </Routes>
          </StateBoundary>
        </div>
      </div>
    </div>
  );
}
function SectionTitle({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="account-section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
function Overview() {
  const { state } = useCommerce();
  const recent = state.orders.slice(0, 2);
  const address = state.addresses.find((a) => a.isDefault);
  return (
    <>
      <SectionTitle
        title={`Hello, ${state.user.name.split(" ")[0]}.`}
        description="Make yourself comfortable. Here’s where things stand."
      />
      {!state.user.verified && (
        <Notice title="Confirm your email">
          <p>Finish setting up your demo account.</p>
          <Link className="text-link" to="/auth/verify">
            Verify email
            <Icon />
          </Link>
        </Notice>
      )}
      <section className="account-section">
        <SectionTitle title="Recent orders">
          <Link className="text-link" to="/account/orders">
            View all
            <Icon />
          </Link>
        </SectionTitle>
        {recent.length ? (
          recent.map((order) => <OrderRow key={order.id} order={order} />)
        ) : (
          <Empty
            title="Your first good find is out there."
            description="Once you place an order, you can follow it here."
          />
        )}
      </section>
      <div className="account-overview-details">
        <section>
          <h3>Your details</h3>
          <p>
            {state.user.name}
            <br />
            {state.user.email}
          </p>
          <Link className="text-link" to="/account/profile">
            Edit your details
            <Icon name="edit" />
          </Link>
        </section>
        <section>
          <h3>Default delivery address</h3>
          {address ? (
            <AddressText address={address} />
          ) : (
            <p>You haven’t saved a delivery address yet.</p>
          )}
          <Link className="text-link" to="/account/addresses">
            Manage addresses
            <Icon name="arrow" />
          </Link>
        </section>
      </div>
      <div className="account-saved-line">
        <div>
          <h3>A place for your favorites.</h3>
          <p>
            {state.saved.length
              ? `${state.saved.length} saved ${state.saved.length === 1 ? "thing" : "things"} to come back to.`
              : "Keep the things you like close by."}
          </p>
        </div>
        <Link className="button outline" to="/saved">
          Your saved things
          <Icon name="heart" />
        </Link>
      </div>
    </>
  );
}

function OrderRow({ order }: { order: Order }) {
  return (
    <article className="account-order-row">
      <div className="account-order-thumb">
        <ProductImage
          image={order.items[0]?.image || ""}
          alt={order.items[0]?.name || "Order item"}
        />
      </div>
      <div className="account-order-primary">
        <Link to={`/account/orders/${order.id}`} className="account-order-id">
          {order.id}
        </Link>
        <span>{date(order.date)}</span>
        <span>
          {order.items.reduce((n, item) => n + item.qty, 0)}{" "}
          {order.items.reduce((n, item) => n + item.qty, 0) === 1
            ? "item"
            : "items"}
        </span>
      </div>
      <div className="account-order-state">
        <Status value={order.status} />
        <strong>{money(order.total)}</strong>
      </div>
      <Link
        to={`/account/orders/${order.id}`}
        className="account-order-open"
        aria-label={`View order ${order.id}`}
      >
        <span>View order</span>
        <Icon />
      </Link>
    </article>
  );
}
function OrderList() {
  const { state } = useCommerce();
  const [params, setParams] = useSearchParams();
  const filter = params.get("status") || "all";
  const query = params.get("q") || "";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const orders = state.orders.filter(
    (order) =>
      (filter === "all" ||
        (filter === "active" &&
          !["delivered", "cancelled", "refunded"].includes(order.status)) ||
        order.status === filter) &&
      (!query || order.id.toLowerCase().includes(query.toLowerCase())),
  );
  const perPage = 5;
  const pages = Math.max(1, Math.ceil(orders.length / perPage));
  const current = Math.min(page, pages);
  return (
    <>
      <SectionTitle
        title="Your orders"
        description="From the first click to your front door."
      />
      <div className="account-order-tools">
        <label className="field">
          <span>Find an order</span>
          <input
            type="search"
            placeholder="Order reference"
            value={query}
            onChange={(e) => {
              params.set("q", e.target.value);
              params.delete("page");
              setParams(params, { replace: true });
            }}
          />
        </label>
        <label className="field">
          <span>Show orders</span>
          <select
            value={filter}
            onChange={(e) => {
              params.set("status", e.target.value);
              params.delete("page");
              setParams(params);
            }}
          >
            <option value="all">All orders</option>
            <option value="active">In progress</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
      </div>
      {orders.length ? (
        <>
          <div className="account-order-list">
            {orders
              .slice((current - 1) * perPage, current * perPage)
              .map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
          </div>
          {pages > 1 && (
            <nav className="account-pagination" aria-label="Order pages">
              <button
                className="button outline"
                disabled={current === 1}
                onClick={() => {
                  params.set("page", String(current - 1));
                  setParams(params);
                }}
              >
                Previous
              </button>
              <span>
                Page {current} of {pages}
              </span>
              <button
                className="button outline"
                disabled={current === pages}
                onClick={() => {
                  params.set("page", String(current + 1));
                  setParams(params);
                }}
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <Empty
          title={
            query || filter !== "all"
              ? "No matching orders."
              : "No orders just yet."
          }
          description={
            query || filter !== "all"
              ? "Try another reference or choose a different status."
              : "Your next good find is waiting in the store."
          }
          to={query || filter !== "all" ? "/account/orders" : "/shop"}
          action={
            query || filter !== "all" ? "Show all orders" : "Explore the store"
          }
          icon="box"
        />
      )}
    </>
  );
}
function AddressText({ address }: { address: Address }) {
  return (
    <address>
      {address.name}
      <br />
      {address.line1}
      <br />
      {address.city}, {address.postalCode}
      <br />
      {address.country}
    </address>
  );
}
function OrderDetails() {
  const { id } = useParams();
  const { state } = useCommerce();
  const scenario = useScenario();
  const order =
    scenario === "missing"
      ? undefined
      : state.orders.find((order) => order.id === id);
  return order ? (
    <OrderView order={order} />
  ) : (
    <Empty
      title="We couldn’t find that order."
      description="Check the reference, or return to your order history."
      to="/account/orders"
      action="Your orders"
      icon="box"
    />
  );
}
function cancellationStatus(order: Order) {
  const event = order.timeline
    .filter((item) => item.title.startsWith("Cancellation"))
    .at(-1);
  if (!event) return "";
  if (order.payment === "refunded") return "refunded";
  return event.title.includes("declined")
    ? "declined"
    : event.title.includes("approved")
      ? "approved"
      : "requested";
}
function OrderView({
  order,
  guest = false,
}: {
  order: Order;
  guest?: boolean;
}) {
  const { state, run, notify } = useCommerce();
  const [reorderResult, setReorderResult] = useState("");
  const canCancel =
    !["paid", "refunded"].includes(order.payment) &&
    !["cancelled", "refunded"].includes(order.status);
  const cancellation = cancellationStatus(order);
  const returnRequest = state.returns.find(
    (item) => item.orderId === order.id && item.status !== "declined",
  );
  const reservationExpired =
    order.reservationEnds !== undefined && order.reservationEnds < Date.now();
  const reorder = async () => {
    let added = 0;
    const skipped: string[] = [];
    for (const item of order.items) {
      const product = state.products.find(
        (product) =>
          product.id === item.productId && product.status === "published",
      );
      const variant = product?.variants.find(
        (variant) => variant.id === item.variantId,
      );
      const inBag =
        state.bag.find(
          (line) =>
            line.productId === item.productId &&
            line.variantId === item.variantId,
        )?.qty || 0;
      if (
        !variant ||
        variant.stock < item.qty + inBag ||
        item.qty + inBag > 9
      ) {
        skipped.push(item.name);
        continue;
      }
      try {
        await run({
          type: "bagAdd",
          productId: item.productId,
          variantId: item.variantId,
          qty: item.qty,
        });
        added += item.qty;
      } catch (error) {
        skipped.push(
          `${item.name}: ${error instanceof Error ? error.message : "unavailable"}`,
        );
      }
    }
    setReorderResult(
      `${added} ${added === 1 ? "item" : "items"} added at current prices.${skipped.length ? ` Not added: ${skipped.join("; ")}.` : ""}`,
    );
    if (added)
      notify(
        "Available items are in your bag. Review current prices before checkout.",
      );
  };
  return (
    <>
      {!guest && (
        <Link className="text-link account-back" to="/account/orders">
          All orders
        </Link>
      )}
      <SectionTitle
        title={`Order ${order.id}`}
        description={`Placed ${date(order.date)} · ${order.items.reduce((sum, item) => sum + item.qty, 0)} items`}
      >
        <Status value={order.status} />
      </SectionTitle>
      {order.payment === "pending" && (
        <Notice title="Payment is processing">
          We’re waiting for the simulated payment result. Don’t pay again while
          this is being checked.
          <Link className="text-link" to={`/payment/${order.id}`}>
            Check payment status
            <Icon />
          </Link>
        </Notice>
      )}
      {order.payment === "failed" && (
        <Notice tone="error" title="Your payment didn’t go through">
          Your order has not been paid.{" "}
          {reservationExpired
            ? "Your reservation has expired; review your bag again."
            : "Try the payment step again while your reservation is active."}
        </Notice>
      )}
      {reservationExpired &&
        !["paid", "refunded"].includes(order.payment) &&
        order.status !== "cancelled" && (
          <Notice tone="warning" title="Your reservation has expired">
            Return to your bag for a fresh availability and price check.
            <Link className="text-link" to="/checkout">
              Review your bag
              <Icon />
            </Link>
          </Notice>
        )}
      {["requested", "approved"].includes(cancellation) && (
        <Notice
          title={
            cancellation === "approved"
              ? "Cancellation approved · refund pending"
              : "Cancellation requested"
          }
        >
          {cancellation === "approved"
            ? "The store team approved your cancellation. Your simulated refund still needs to be processed."
            : "The store team will review your request."}{" "}
          Your order is blocked from shipping while the refund is pending. A
          request is not a completed refund.
        </Notice>
      )}
      {cancellation === "declined" && (
        <Notice tone="warning" title="Cancellation declined">
          The demo store team declined the cancellation request. Your order can
          continue toward delivery.
        </Notice>
      )}
      {order.refundStatus === "failed" && (
        <Notice tone="warning" title="Refund needs attention">
          Your refund has not completed. The store team needs to resolve it.
          Shipping remains blocked.
        </Notice>
      )}
      {order.refunded > 0 && (
        <Notice tone="success" title={`${money(order.refunded)} refunded`}>
          This is the confirmed simulated refund amount.
          {order.refunded < order.total &&
            ` ${money(order.total - order.refunded)} remains paid.`}
        </Notice>
      )}
      <div className="account-order-detail">
        <div>
          <section className="account-order-items">
            <h3>The good things</h3>
            {order.items.map((item) => (
              <article key={item.id} className="account-line-item">
                <ProductImage image={item.image} alt={item.name} />
                <div>
                  <Link
                    to={`/product/${item.productId}`}
                    className="account-item-name"
                  >
                    {item.name}
                  </Link>
                  <p>{item.variant}</p>
                  <p>
                    Quantity {item.qty} · {money(item.price)} each
                  </p>
                  {!guest && order.status === "delivered" && (
                    <Link
                      className="text-link"
                      to={`/account/review/${item.productId}`}
                    >
                      {state.reviews.some(
                        (review) => review.productId === item.productId,
                      )
                        ? "Edit your review"
                        : "Write a review"}
                      <Icon name="star" />
                    </Link>
                  )}
                </div>
                <strong>{money(item.price * item.qty)}</strong>
              </article>
            ))}
          </section>
          <section className="account-timeline">
            <h3>Order progress</h3>
            <ol>
              {order.timeline.map((event, index) => (
                <li key={`${event.title}-${index}`}>
                  <Icon name="check" />
                  <div>
                    <strong>{event.title}</strong>
                    <span>{event.date}</span>
                  </div>
                </li>
              ))}
            </ol>
            {order.status === "packing" && (
              <p className="account-muted">Your order is being packed.</p>
            )}
            {order.status === "cancelled" && (
              <p className="account-muted">This order has been cancelled.</p>
            )}
            {order.tracking && (
              <div className="account-tracking">
                <Icon name="truck" />
                <div>
                  <strong>
                    {order.status === "delivered" ? "Delivered" : "On its way"}
                  </strong>
                  <p>
                    Tracking reference: <span>{order.tracking}</span>
                  </p>
                  <small>
                    Illustrative tracking in this preview; no carrier
                    connection.
                  </small>
                </div>
              </div>
            )}
          </section>
        </div>
        <aside className="account-order-aside">
          <section>
            <h3>Order total</h3>
            <dl className="account-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{order.shipping ? money(order.shipping) : "Free"}</dd>
              </div>
              {order.discount > 0 && (
                <div>
                  <dt>Discount</dt>
                  <dd>−{money(order.discount)}</dd>
                </div>
              )}
              <div className="account-total">
                <dt>Total</dt>
                <dd>{money(order.total)}</dd>
              </div>
            </dl>
            <p className="account-payment-status">
              Payment <Status value={order.payment} />
            </p>
          </section>
          <section>
            <h3>Delivery address</h3>
            <AddressText address={order.address} />
          </section>
          <section>
            <h3>Order contact</h3>
            <p className="account-wrap-anywhere">{order.email}</p>
            <small>
              Saved with this order. Editing your profile won’t change it.
            </small>
          </section>
        </aside>
      </div>
      <div className="account-order-actions">
        {canCancel && order.payment !== "pending" && !reservationExpired && (
          <Link className="button red" to={`/payment/${order.id}`}>
            Continue payment
            <Icon />
          </Link>
        )}
        {canCancel && (
          <ConfirmButton
            title="Cancel this unpaid order?"
            description="Your reserved items will be released. The items in your bag will stay there for another time."
            onConfirm={async () => {
              await run({ type: "cancelOrder", id: order.id });
              notify("Your unpaid order has been cancelled.");
            }}
          >
            Cancel unpaid order
          </ConfirmButton>
        )}
        <AsyncAction onClick={reorder}>
          Add available items to bag
          <Icon name="bag" />
        </AsyncAction>
        {!guest && order.status === "delivered" && !returnRequest && (
          <Link
            className="button outline"
            to={`/account/returns?order=${order.id}`}
          >
            Start a return
            <Icon name="return" />
          </Link>
        )}
        {!guest && returnRequest && (
          <Link className="text-link" to="/account/returns">
            View return · {returnRequest.status}
            <Icon />
          </Link>
        )}
      </div>
      {reorderResult && (
        <Notice>
          {reorderResult}
          <Link className="text-link" to="/checkout">
            Review your bag
            <Icon />
          </Link>
        </Notice>
      )}
      {!guest &&
        ["paid", "packing"].includes(order.status) &&
        order.refundStatus === "none" && (
          <section className="account-section account-cancel-request">
            <h3>Need to cancel?</h3>
            <p>
              Ask the store team before your order ships. A refund is only
              confirmed after the request is approved and processed.
            </p>
            <ActionForm
              submitLabel="Request cancellation"
              success="Your cancellation request has been sent to the demo store team."
              onSubmit={async (data) => {
                await run({
                  type: "requestCancellation",
                  id: order.id,
                  reason: value(data, "cancellationReason"),
                });
              }}
            >
              <Field label="Reason for cancellation" name="cancellationReason">
                <select
                  id="field-cancellationReason"
                  name="cancellationReason"
                  required
                  defaultValue=""
                >
                  <option value="" disabled>
                    Select a reason
                  </option>
                  <option>Ordered by mistake</option>
                  <option>Need to change the order</option>
                  <option>No longer needed</option>
                  <option>Other</option>
                </select>
              </Field>
            </ActionForm>
          </section>
        )}
      {guest && (
        <Notice title="Keep this order close">
          <Link className="text-link" to="/auth/register">
            Create a demo account
          </Link>{" "}
          to explore account features. Secure linking of a guest purchase to an
          account is not connected in this preview.
        </Notice>
      )}
    </>
  );
}

function Profile() {
  const { state, run, notify } = useCommerce();
  const [replacement, setReplacement] = useState("");
  return (
    <>
      <SectionTitle
        title="Your details"
        description="A few familiar details make Common feel like home."
      />
      <ActionForm
        className="account-form"
        submitLabel="Save your details"
        success="Your details have been saved for this session."
        onSubmit={async (data) => {
          const email = value(data, "email");
          await run({
            type: "saveProfile",
            name: value(data, "name"),
            email: state.user.email,
          });
          setReplacement(email !== state.user.email ? email : "");
        }}
      >
        <Field label="Full name" name="name" defaultValue={state.user.name} />
        <Field
          label="Email address"
          name="email"
          type="email"
          defaultValue={state.user.email}
          hint="A replacement email needs verification before it becomes your account email."
        />
      </ActionForm>
      {replacement && (
        <section className="account-section">
          <h3>Confirm your new email</h3>
          <p>
            A verification message would be sent to{" "}
            <strong>{replacement}</strong>. Your current email stays in place
            until you confirm. No email is sent in this preview.
          </p>
          <div className="button-row">
            <AsyncAction
              className="button red"
              onClick={async () => {
                await run({
                  type: "saveProfile",
                  name: state.user.name,
                  email: replacement,
                });
                await run({ type: "verifyEmail" });
                setReplacement("");
                notify(
                  "Your replacement demo email has been verified and saved.",
                );
              }}
            >
              Simulate email verification
              <Icon name="mail" />
            </AsyncAction>
            <button
              className="button outline"
              type="button"
              onClick={() => setReplacement("")}
            >
              Cancel email change
            </button>
          </div>
        </section>
      )}
      <section className="account-section account-detail-notes">
        <h3>Email verification</h3>
        <Status value={state.user.verified ? "verified" : "unverified"} />
        <p>
          {state.user.verified
            ? "Your demo email address has been confirmed."
            : "Confirm your email to complete your account setup."}
        </p>
        {!state.user.verified && (
          <Link className="text-link" to="/auth/verify">
            Verify email address
            <Icon />
          </Link>
        )}
        <p className="account-muted">
          Your changes won’t alter contact or delivery details saved with
          previous orders.
        </p>
      </section>
    </>
  );
}

function Addresses() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const address = editing && editing !== "new" ? editing : undefined;
  return (
    <>
      <SectionTitle
        title="Delivery addresses"
        description="One less thing to fill in next time."
      >
        <button
          className="button outline"
          type="button"
          onClick={() => setEditing("new")}
        >
          Add an address
          <Icon name="plus" />
        </button>
      </SectionTitle>
      {state.addresses.length ? (
        <div className="account-address-list">
          {state.addresses.map((item) => (
            <section className="account-address" key={item.id}>
              <div className="account-address-title">
                <h3>{item.label}</h3>
                {item.isDefault && <Status value="default" />}
              </div>
              <AddressText address={item} />
              <div className="account-address-actions">
                <button
                  className="text-link"
                  type="button"
                  onClick={() => setEditing(item)}
                >
                  Edit
                  <Icon name="edit" />
                </button>
                {!item.isDefault && (
                  <AsyncAction
                    className="text-link"
                    onClick={async () => {
                      await run({
                        type: "saveAddress",
                        address: { ...item, isDefault: true },
                      });
                      notify("Default delivery address updated.");
                    }}
                  >
                    Make default
                  </AsyncAction>
                )}
                <ConfirmButton
                  title="Remove this address?"
                  description="This removes it from your saved addresses. Existing orders keep their original delivery details."
                  onConfirm={async () => {
                    await run({ type: "removeAddress", id: item.id });
                    if (address?.id === item.id) setEditing(null);
                    notify("Address removed.");
                  }}
                >
                  Remove
                </ConfirmButton>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="account-address-empty">
          <Icon name="home" />
          <h3>Your first address belongs here.</h3>
          <p>
            Save a delivery address to make your next checkout a little easier.
          </p>
          <button className="button red" onClick={() => setEditing("new")}>
            Add your first address
            <Icon name="plus" />
          </button>
        </div>
      )}
      {editing && (
        <section className="account-section account-address-editor">
          <SectionTitle title={address ? "Edit address" : "Add an address"}>
            <button
              className="text-link"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel
              <Icon name="close" />
            </button>
          </SectionTitle>
          <ActionForm
            className="account-form"
            key={address?.id || "new"}
            submitLabel={address ? "Save address" : "Add address"}
            onSubmit={async (data) => {
              await run({
                type: "saveAddress",
                address: {
                  id: address?.id || crypto.randomUUID(),
                  label: value(data, "label"),
                  name: value(data, "addressName"),
                  line1: value(data, "line1"),
                  city: value(data, "city"),
                  postalCode: value(data, "postalCode"),
                  country: value(data, "country"),
                  isDefault:
                    Boolean(address?.isDefault) ||
                    !state.addresses.length ||
                    Boolean(data.get("isDefault")),
                },
              });
              setEditing(null);
              notify("Delivery address saved.");
            }}
          >
            <Field
              label="Address name"
              name="label"
              defaultValue={address?.label}
              hint="For example, Home or Work."
            />
            <Field
              label="Recipient’s full name"
              name="addressName"
              defaultValue={address?.name || state.user.name}
            />
            <Field
              label="Street address"
              name="line1"
              defaultValue={address?.line1}
            />
            <div className="account-field-grid">
              <Field label="City" name="city" defaultValue={address?.city} />
              <Field
                label="Postal code"
                name="postalCode"
                defaultValue={address?.postalCode}
              />
            </div>
            <Field label="Country" name="country">
              <select
                name="country"
                id="field-country"
                defaultValue="United States"
              >
                <option>United States</option>
              </select>
            </Field>
            <label className="account-check">
              <input
                name="isDefault"
                type="checkbox"
                disabled={
                  Boolean(address?.isDefault) || !state.addresses.length
                }
                defaultChecked={address?.isDefault || !state.addresses.length}
              />
              <span>
                Use as my default delivery address
                {address?.isDefault && (
                  <small className="account-default-hint">
                    To change this, make another saved address the default.
                  </small>
                )}
              </span>
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}

function Security() {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const [changed, setChanged] = useState(0);
  const [closure, setClosure] = useState(false);
  const [proof, setProof] = useState("");
  return (
    <>
      <SectionTitle
        title="Sign-in & security"
        description="A little care for your corner of Common."
      />
      <section>
        <h3>Change your password</h3>
        <p className="account-section-copy">
          Use a made-up password here. This preview validates the form and
          simulates a change; it never saves or authenticates passwords.
        </p>
        {changed > 0 && (
          <Notice tone="success">
            Your demo password change is complete. No password was saved.
          </Notice>
        )}
        <ActionForm
          key={changed}
          className="account-form"
          submitLabel="Change demo password"
          success="Password change simulated. No password was saved."
          onSubmit={async (data) => {
            checkPasswords(data);
            if (!value(data, "currentPassword"))
              throw new Error("Enter a demo current password.");
            await pause();
            setChanged((count) => count + 1);
            notify("Demo password change complete.");
          }}
        >
          <PasswordFields current />
        </ActionForm>
      </section>
      <section className="account-section">
        <h3>Session</h3>
        <p>
          You’re signed in to a synthetic account in this browser session.
          Refreshing starts a new signed-out session.
        </p>
        <AsyncAction
          onClick={async () => {
            await run({ type: "signOut" });
            navigate("/auth/login");
            notify("Demo session ended.");
          }}
        >
          Sign out of this session
          <Icon name="lock" />
        </AsyncAction>
      </section>
      <section className="account-section account-close">
        <h3>Close your account</h3>
        <p>
          Closing this demo account signs you out and clears your optional
          profile, saved addresses, favorites and bag. Synthetic order and
          refund records remain for the store’s order history.
        </p>
        <button
          className="text-link account-danger-link"
          type="button"
          onClick={() => setClosure(!closure)}
          aria-expanded={closure}
        >
          {closure ? "Keep my account" : "Close my demo account"}
          <Icon name={closure ? "close" : "arrow"} />
        </button>
        {closure && (
          <div className="account-closure-confirm">
            <Notice tone="warning" title="This clears your demo account">
              This action cannot be undone in this session. Type your current
              email to confirm access before closing.
            </Notice>
            <label className="field">
              <span>Confirm account email</span>
              <input
                type="email"
                value={proof}
                onChange={(e) => setProof(e.target.value)}
                autoComplete="off"
              />
            </label>
            {proof.trim().toLowerCase() === state.user.email.toLowerCase() ? (
              <ConfirmButton
                title="Close your demo account?"
                description="Your profile, saved addresses, favorites and bag will be cleared, and you will be signed out. Synthetic order/refund records are retained."
                danger
                onConfirm={async () => {
                  await run({ type: "closeAccount" });
                  navigate("/home");
                  notify("Your demo account has been closed.");
                }}
              >
                Permanently close demo account
              </ConfirmButton>
            ) : (
              <button className="button outline" disabled>
                Confirm your email to continue
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function Returns() {
  const { state, run, notify } = useCommerce();
  const [params] = useSearchParams();
  const delivered = state.orders.filter(
    (order) => order.status === "delivered",
  );
  const [selected, setSelected] = useState(params.get("order") || "");
  const order = delivered.find((order) => order.id === selected);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const cancellations = state.orders.filter((order) =>
    order.timeline.some((event) =>
      event.title.startsWith("Cancellation requested"),
    ),
  );
  const activeReturn =
    order &&
    state.returns.some(
      (request) =>
        request.orderId === order.id && request.status !== "declined",
    );
  return (
    <>
      <SectionTitle
        title="Returns & cancellations"
        description="If something isn’t quite right, start here."
      />
      {(state.returns.length > 0 || cancellations.length > 0) && (
        <section className="account-cases">
          <h3>Your requests</h3>
          {state.returns.map((request) => (
            <ReturnRow key={request.id} request={request} />
          ))}
          {cancellations.map((order) => (
            <article key={order.id} className="account-case">
              <div>
                <h4>Cancellation · {order.id}</h4>
                <p>
                  {order.timeline
                    .find((event) =>
                      event.title.startsWith("Cancellation requested"),
                    )
                    ?.title.replace("Cancellation requested: ", "")}
                </p>
                <Link className="text-link" to={`/account/orders/${order.id}`}>
                  View order
                  <Icon />
                </Link>
              </div>
              <Status value={cancellationStatus(order) || "requested"} />
            </article>
          ))}
        </section>
      )}
      <section className="account-section account-return-start">
        <h3>Start a return</h3>
        <p>
          Choose a delivered order and tell us what you’d like to send back. A
          request needs the store team’s approval before you send anything.
        </p>
        {delivered.length ? (
          <>
            <label className="field">
              <span>Delivered order</span>
              <select
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setSelectedIds([]);
                  setQuantities({});
                }}
              >
                <option value="">Choose an order</option>
                {delivered.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.id} · {date(order.date)}
                  </option>
                ))}
              </select>
            </label>
            {order &&
              (activeReturn ? (
                <Notice>
                  A return is already in progress for this order. Follow its
                  status above.
                </Notice>
              ) : (
                <ActionForm
                  key={order.id}
                  className="account-return-form"
                  submitLabel="Submit return request"
                  onSubmit={async (data) => {
                    if (!selectedIds.length)
                      throw new Error("Select at least one item to return.");
                    await run({
                      type: "requestReturn",
                      request: {
                        id: `RT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
                        orderId: order.id,
                        itemIds: selectedIds,
                        quantities: Object.fromEntries(
                          selectedIds.map((id) => [
                            id,
                            quantities[id] ||
                              order.items.find((item) => item.id === id)!.qty,
                          ]),
                        ),
                        reason: value(data, "returnReason"),
                        notes: value(data, "returnNotes"),
                        status: "requested",
                      },
                    });
                    notify("Return request sent to the demo store team.");
                    setSelected("");
                    setSelectedIds([]);
                    setQuantities({});
                  }}
                >
                  <fieldset>
                    <legend>Items to return</legend>
                    {order.items.map((item) => (
                      <div className="account-return-item" key={item.id}>
                        <input
                          type="checkbox"
                          aria-label={`Return ${item.name}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={(e) =>
                            setSelectedIds((ids) =>
                              e.target.checked
                                ? [...ids, item.id]
                                : ids.filter((id) => id !== item.id),
                            )
                          }
                        />
                        <ProductImage image={item.image} alt={item.name} />
                        <span>
                          <strong>{item.name}</strong>
                          <small>
                            {item.variant} · Quantity {item.qty}
                          </small>
                          <small>
                            {money(item.price * item.qty)} originally paid
                            before order discounts
                          </small>
                        </span>
                        <label className="account-return-quantity">
                          <span>Return quantity</span>
                          <input
                            type="number"
                            min="1"
                            max={item.qty}
                            disabled={!selectedIds.includes(item.id)}
                            value={quantities[item.id] || item.qty}
                            onChange={(e) =>
                              setQuantities((old) => ({
                                ...old,
                                [item.id]: Number(e.target.value),
                              }))
                            }
                            aria-label={`Quantity of ${item.name} to return`}
                          />
                        </label>
                      </div>
                    ))}
                  </fieldset>
                  <Field label="Reason for return" name="returnReason">
                    <select
                      name="returnReason"
                      id="field-returnReason"
                      required
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Choose a reason
                      </option>
                      <option>Not quite what I expected</option>
                      <option>Wrong size or fit</option>
                      <option>Item arrived damaged</option>
                      <option>Incorrect item received</option>
                      <option>Other</option>
                    </select>
                  </Field>
                  <Field
                    label="Anything else we should know?"
                    name="returnNotes"
                    required={false}
                  >
                    <textarea
                      name="returnNotes"
                      id="field-returnNotes"
                      maxLength={2000}
                      rows={4}
                    />
                  </Field>
                  <Notice>
                    Submitting a return does not issue a refund or add stock.
                    The team reviews it, confirms receipt, then processes any
                    eligible refund.
                  </Notice>
                </ActionForm>
              ))}
          </>
        ) : (
          <Empty
            title="No delivered orders to return."
            description="You can request a return here once an order is marked delivered. For an unshipped paid order, request a cancellation from its order page."
            to="/account/orders"
            action="View your orders"
            icon="return"
          />
        )}
      </section>
      <section className="account-section">
        <h3>Need to cancel an order?</h3>
        <p>
          Open an order to cancel an unpaid checkout or request cancellation
          before a paid order ships.
        </p>
        <Link className="text-link" to="/account/orders">
          Go to your orders
          <Icon />
        </Link>
      </section>
    </>
  );
}
function ReturnRow({ request }: { request: ReturnRequest }) {
  const { state } = useCommerce();
  const order = state.orders.find((order) => order.id === request.orderId);
  const steps = ["requested", "approved", "received", "refunded"];
  const current = steps.indexOf(request.status);
  return (
    <article className="account-case account-return-case">
      <div className="account-case-heading">
        <div>
          <h4>{request.id}</h4>
          <Link className="text-link" to={`/account/orders/${request.orderId}`}>
            Order {request.orderId}
            <Icon />
          </Link>
        </div>
        <Status value={request.status} />
      </div>
      <p>{request.reason}</p>
      {request.notes && <p className="account-muted">{request.notes}</p>}
      {request.note && (
        <p>
          <strong>Store team: </strong>
          {request.note}
        </p>
      )}
      <p>
        {order?.items
          .filter((item) => request.itemIds.includes(item.id))
          .map(
            (item) =>
              `${item.name} (×${request.quantities?.[item.id] || item.qty})`,
          )
          .join(", ")}
      </p>
      {request.status === "declined" ? (
        <Notice tone="warning">
          The demo store team declined this request. You can submit a new
          request if more information is needed.
        </Notice>
      ) : (
        <ol className="account-return-progress" aria-label="Return progress">
          {steps.map((step, index) => (
            <li key={step} className={index <= current ? "complete" : ""}>
              {index <= current && <Icon name="check" />}
              <span>
                {step === "requested"
                  ? "Requested"
                  : step === "approved"
                    ? "Approved"
                    : step === "received"
                      ? "Received"
                      : "Refunded"}
              </span>
            </li>
          ))}
        </ol>
      )}
      {request.status === "approved" && (
        <Notice>
          Your return is approved in this preview. Shipping instructions would
          be supplied by the connected store service. No parcel is expected.
        </Notice>
      )}
      {request.status === "received" && (
        <Notice>
          The store team has marked these items received. A refund has not yet
          been confirmed.
        </Notice>
      )}
    </article>
  );
}

function ReviewPage() {
  const { productId } = useParams();
  const { state, run, notify } = useCommerce();
  const scenario = useScenario();
  const product =
    scenario === "missing"
      ? undefined
      : state.products.find((product) => product.id === productId);
  const review = state.reviews.find((review) => review.productId === productId);
  const eligible = state.orders.some(
    (order) =>
      order.status === "delivered" &&
      order.items.some((item) => item.productId === productId),
  );
  const [rating, setRating] = useState(review?.rating || 0);
  if (!product)
    return (
      <Empty
        title="We couldn’t find that product."
        description="Return to your orders to choose a product to review."
        to="/account/orders"
        action="View your orders"
      />
    );
  if (!eligible)
    return (
      <Empty
        title="A review comes after delivery."
        description="You can review products from your delivered purchases. Find a delivered order to get started."
        to="/account/orders"
        action="View your orders"
        icon="star"
      />
    );
  return (
    <>
      <SectionTitle
        title={review ? "Your review" : "Share a little feedback."}
        description="A thoughtful review helps the next person find their good thing."
      />
      <div className="account-review-product">
        <ProductImage image={product.image} alt={product.alt} />
        <div>
          <span>{product.brand}</span>
          <h3>{product.name}</h3>
          <p>Verified demo purchase</p>
        </div>
      </div>
      {review && (
        <Notice title="Your review status">
          <Status value={review.status} />
          <p>
            {review.status === "pending"
              ? "The store team will review your submission before it is published."
              : review.status === "hidden"
                ? "This review is not visible to shoppers. Editing it will resubmit it for moderation."
                : "Your review is visible on this product in the demo."}
          </p>
        </Notice>
      )}
      <ActionForm
        className="account-form"
        submitLabel={review ? "Update review" : "Submit review"}
        success="Your review has been submitted for moderation."
        onSubmit={async (data) => {
          if (!rating) throw new Error("Choose a rating from 1 to 5.");
          await run({
            type: "saveReview",
            review: {
              id: review?.id || crypto.randomUUID(),
              productId: product.id,
              rating,
              title: value(data, "reviewTitle"),
              body: value(data, "reviewBody"),
              status: "pending",
            },
          });
          notify("Thanks. Your review is awaiting moderation.");
        }}
      >
        <fieldset className="account-rating">
          <legend>Your rating</legend>
          <div>
            {[1, 2, 3, 4, 5].map((number) => (
              <button
                key={number}
                type="button"
                aria-pressed={rating === number}
                aria-label={`${number} ${number === 1 ? "star" : "stars"}`}
                className={number <= rating ? "selected" : ""}
                onClick={() => setRating(number)}
              >
                <Icon name="star" />
                <span>{number}</span>
              </button>
            ))}
          </div>
          <span>{rating ? `${rating} of 5 stars` : "Choose a rating"}</span>
        </fieldset>
        <Field
          label="Review title"
          name="reviewTitle"
          defaultValue={review?.title}
        />
        <Field label="Your review" name="reviewBody">
          <textarea
            id="field-reviewBody"
            name="reviewBody"
            rows={6}
            maxLength={2000}
            defaultValue={review?.body}
            required
          />
        </Field>
        <p className="account-muted">
          Share your experience with the product. Please keep personal details
          out of your review.
        </p>
      </ActionForm>
      {review && (
        <div className="account-section">
          <ConfirmButton
            title="Withdraw your review?"
            description="Your review will no longer be visible to shoppers. You can write a fresh review later."
            onConfirm={async () => {
              await run({ type: "removeReview", id: review.id });
              notify("Your review has been removed.");
            }}
          >
            Withdraw review
          </ConfirmButton>
        </div>
      )}
    </>
  );
}

export function GuestOrderPage() {
  const { state } = useCommerce();
  const [authorized, setAuthorized] = useState("");
  const scenario = useScenario();
  const order = state.orders.find((order) => order.id === authorized);
  return (
    <div className="wrap account-page guest-order-page">
      <PageHeading
        title="Find your order"
        description="A good thing is on its way. Let’s see where it is."
      />
      <StateBoundary>
        {order ? (
          <>
            <div className="guest-proof-banner">
              <Notice title="Synthetic guest access">
                You opened this one demo order using illustrative access proof.
                Real order access requires a secure, order-scoped backend link.
              </Notice>
              <button
                className="text-link"
                type="button"
                onClick={() => setAuthorized("")}
              >
                Look up another order
                <Icon name="search" />
              </button>
            </div>
            <OrderView order={order} guest />
          </>
        ) : (
          <div className="guest-order-layout">
            <div>
              <h2>No account? No problem.</h2>
              <p>
                Use your order reference, checkout email and the access code
                from your order message to open a guest purchase.
              </p>
              <Notice title="Try the demo">
                Reference: <strong>CM-1032</strong>
                <br />
                Email: <strong>avery@example.test</strong>
                <br />
                Synthetic access code: <strong>DEMO-ACCESS</strong>
                <p>
                  These are public sample details. No real email or secure
                  access check takes place.
                </p>
              </Notice>
              <Link className="text-link" to="/auth/login">
                Have an account? Sign in
                <Icon />
              </Link>
            </div>
            <ActionForm
              submitLabel="Find guest order"
              onSubmit={async (data) => {
                await pause();
                if (scenario === "expired")
                  throw new Error(
                    "This demo access code has expired. Open Find your order again to use a fresh synthetic code.",
                  );
                const candidate = state.orders.find(
                  (order) =>
                    order.id.toUpperCase() ===
                      value(data, "orderReference").toUpperCase() &&
                    order.email.toLowerCase() ===
                      value(data, "orderEmail").toLowerCase(),
                );
                if (
                  scenario === "missing" ||
                  scenario === "invalid" ||
                  !candidate ||
                  value(data, "accessCode") !== "DEMO-ACCESS"
                )
                  throw new Error(
                    "Those details don’t match a demo guest order. Check all three fields and try again.",
                  );
                setAuthorized(candidate.id);
              }}
            >
              <Field
                label="Order reference"
                name="orderReference"
                hint="For example, CM-1032."
              />
              <Field
                label="Checkout email address"
                name="orderEmail"
                type="email"
              />
              <Field
                label="Order access code"
                name="accessCode"
                hint="Use DEMO-ACCESS for this synthetic preview."
              />
            </ActionForm>
          </div>
        )}
      </StateBoundary>
    </div>
  );
}
