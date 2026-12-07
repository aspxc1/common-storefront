import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useCommerce } from "../lib/commerce";
import {
  ApiError,
  fetchCheckoutQuote,
  startApiPaymentSession,
  type CheckoutQuote,
} from "../lib/api";
import { quote } from "../lib/engine";
import { isApiMode, isLive } from "../lib/features";
import type { Address, Order } from "../types";
import {
  ActionForm,
  Empty,
  Field,
  Icon,
  money,
  Notice,
  PageHeading,
  ProductImage,
  StateBoundary,
  useScenario,
} from "../components/ui";

export function OrderSummary({
  order,
  promotion = "",
  liveQuote,
}: {
  order?: Order;
  promotion?: string;
  liveQuote?: CheckoutQuote;
}) {
  const { state } = useCommerce();
  const quoteLines = new Map(
    liveQuote?.items.map((item) => [item.variantId, item]) ?? [],
  );
  const lines =
    order?.items ||
    state.bag.map((l) => {
      const p = state.products.find((p) => p.id === l.productId);
      const v = p?.variants.find((v) => v.id === l.variantId);
      const qLine = quoteLines.get(l.variantId);
      return {
        ...l,
        name: qLine?.name ?? p?.name ?? "Item",
        image: p?.image ?? "",
        price: qLine?.unitPrice ?? v?.price ?? p?.price ?? 0,
        variant: qLine?.variant ?? (v ? `${v.color} / ${v.size}` : ""),
      };
    });
  let totals;
  if (order) {
    totals = order;
  } else if (liveQuote) {
    totals = liveQuote;
  } else {
    try {
      totals = quote(state, promotion);
    } catch {
      totals = quote(state);
    }
  }
  return (
    <aside className="checkout-order">
      <h2>
        Your good finds <span>({lines.reduce((n, l) => n + l.qty, 0)})</span>
      </h2>
      {lines.map((l) => (
        <div className="checkout-item" key={l.id}>
          <ProductImage image={l.image} alt={l.name} />
          <div>
            {l.name}
            <small>
              {l.variant} · Qty {l.qty}
            </small>
          </div>
          <strong>{money(l.price * l.qty)}</strong>
        </div>
      ))}
      <div className="order-totals">
        <div>
          <span>Subtotal</span>
          <span>{money(totals.subtotal)}</span>
        </div>
        <div>
          <span>{isApiMode ? "Standard delivery" : "Sample delivery"}</span>
          <span>{totals.shipping ? money(totals.shipping) : "On us"}</span>
        </div>
        {totals.discount > 0 && (
          <div>
            <span>Discount</span>
            <span>−{money(totals.discount)}</span>
          </div>
        )}
        <div>
          <span>{isApiMode ? "Estimated tax" : "Demo tax"}</span>
          <span>$0.00</span>
        </div>
        <div className="order-total">
          <span>Total</span>
          <strong>{money(totals.total)}</strong>
        </div>
      </div>
      <p className="small-print">
        {isApiMode
          ? "USD · Server-calculated pricing. Sandbox checkout — no real payment is processed."
          : "USD · Illustrative pricing and tax. No payment is collected in this frontend demo."}
      </p>
    </aside>
  );
}
export function Checkout() {
  const { state, run, placeOrder } = useCommerce();
  const navigate = useNavigate();
  const scenario = useScenario();
  const [params, setParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState<Address | undefined>(
    state.addresses.find((a) => a.isDefault),
  );
  const [email, setEmail] = useState(
    state.role !== "guest" ? state.user.email : "",
  );
  const [promo, setPromo] = useState("");
  const [code, setCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [ack, setAck] = useState(false);
  const [guest, setGuest] = useState(false);
  const [liveQuote, setLiveQuote] = useState<CheckoutQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [priceChanged, setPriceChanged] = useState(false);
  const id = useRef("CM-" + crypto.randomUUID().slice(0, 8).toUpperCase());
  const [pendingId, setPendingId] = useState("");

  useEffect(() => {
    if (!isApiMode || state.role === "guest" || state.bag.length === 0) {
      return;
    }
    let cancelled = false;
    setQuoteError("");
    fetchCheckoutQuote(
      state.bag.map((l) => ({ variantId: l.variantId, qty: l.qty })),
    )
      .then((res) => {
        if (!cancelled) {
          setLiveQuote(res.quote);
          setQuoteError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLiveQuote(null);
          setQuoteError(
            err instanceof Error
              ? err.message
              : "Could not calculate checkout quote.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [state.role, state.bag]);

  if (!state.bag.length)
    return (
      <div className="wrap">
        <PageHeading title="Almost yours." />
        <Empty
          title="Start with a good find."
          description="Add something to your bag before checkout."
        />
      </div>
    );
  const changed =
    priceChanged || scenario === "price-changed" || scenario === "stock-changed";
  return (
    <div className="wrap checkout-page">
      <PageHeading
        title="Almost yours."
        description="A few details, then your good finds are on their way."
      />
      <StateBoundary>
        <ol className="checkout-steps" aria-label="Checkout progress">
          {["Delivery", "Review", "Payment"].map((t, i) => (
            <li
              key={t}
              aria-current={step === i + 1 ? "step" : undefined}
              className={step >= i + 1 ? "active" : ""}
            >
              <span>{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        {state.role === "guest" && !guest ? (
          <div className="checkout-layout">
            <section className="checkout-signin">
              <h2>A good place to pick up.</h2>
              <p>
                {isApiMode
                  ? "Sign in to place your order and track its status in your account."
                  : "Sign in for order history and a bag that follows you. Or try the guest purchase flow."}
              </p>
              <Link className="button red" to="/auth/login?next=/checkout">
                Sign in to continue
                <Icon />
              </Link>
              <Link className="text-link" to="/auth/register?next=/checkout">
                Create an account
              </Link>
              {isLive("guestCheckout") && (
                <>
                  <button
                    className="button outline"
                    onClick={() => setGuest(true)}
                  >
                    Continue as a demo guest
                    <Icon />
                  </button>
                  <p className="muted">
                    Demo only. Use sample contact information.
                  </p>
                </>
              )}
            </section>
            <OrderSummary />
          </div>
        ) : (
          <div className="checkout-layout">
            <div>
              <Notice>
                {isApiMode
                  ? "Fullstack sandbox checkout · Orders and stock holds are saved to the database, but no real payment is charged and no real goods are shipped."
                  : "Frontend demonstration · use sample details. Nothing is sent or charged."}
              </Notice>
              {isApiMode && quoteError && (
                <Notice tone="error">{quoteError}</Notice>
              )}
              {scenario === "expired" && (
                <Notice tone="warning" title="Your reservation expired.">
                  Review your delivery details and start a fresh quote.{" "}
                  <button
                    className="text-link"
                    onClick={() => {
                      params.delete("state");
                      setParams(params);
                      setStep(1);
                    }}
                  >
                    Start fresh
                  </button>
                </Notice>
              )}
              {step === 1 ? (
                <ActionForm
                  submitLabel="Continue to review"
                  onSubmit={(data) => {
                    setAddress({
                      id: "checkout",
                      label: "Delivery",
                      name: String(data.get("name")),
                      line1: String(data.get("line1")),
                      city: String(data.get("city")),
                      postalCode: String(data.get("postalCode")),
                      country: String(data.get("country")),
                      isDefault: false,
                    });
                    setEmail(String(data.get("email")));
                    setStep(2);
                  }}
                >
                  <h2>Where shall we send it?</h2>
                  {state.role !== "guest" && state.addresses.length > 0 && (
                    <label className="field">
                      Use a saved address
                      <select
                        value={address?.id || ""}
                        onChange={(e) =>
                          setAddress(
                            state.addresses.find(
                              (a) => a.id === e.target.value,
                            ),
                          )
                        }
                      >
                        <option value="">A new address</option>
                        {state.addresses.map((a) => (
                          <option value={a.id} key={a.id}>
                            {a.label} — {a.line1}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="field-grid" key={address?.id || "new"}>
                    <Field
                      label="Full name"
                      name="name"
                      defaultValue={address?.name}
                    />
                    <Field
                      label="Email address"
                      name="email"
                      type="email"
                      defaultValue={email}
                    />
                    <Field
                      label="Street address"
                      name="line1"
                      defaultValue={address?.line1}
                    />
                    <Field
                      label="City"
                      name="city"
                      defaultValue={address?.city}
                    />
                    <Field
                      label="Postal code"
                      name="postalCode"
                      defaultValue={address?.postalCode}
                    />
                    <Field label="Country" name="country">
                      <select
                        id="field-country"
                        name="country"
                        required
                        defaultValue="United States"
                      >
                        <option>United States</option>
                      </select>
                    </Field>
                  </div>
                  <div className="delivery-choice">
                    <Icon name="truck" />
                    <div>
                      <strong>Standard delivery</strong>
                      <p>
                        {isApiMode
                          ? "Estimated 3–5 working days. "
                          : "Illustrative 3–5 working days. "}
                        {(liveQuote ? liveQuote.shipping : quote(state).shipping)
                          ? "$5.00"
                          : "Free delivery"}
                        .
                      </p>
                    </div>
                  </div>
                </ActionForm>
              ) : (
                <>
                  <div className="section-divider heading-row">
                    <h2>A last little look.</h2>
                    <button className="text-link" onClick={() => setStep(1)}>
                      Edit delivery details
                    </button>
                  </div>
                  <div className="review-address">
                    <h3>Deliver to</h3>
                    <p>
                      {address?.name}
                      <br />
                      {address?.line1}
                      <br />
                      {address?.city}, {address?.postalCode}
                      <br />
                      {address?.country}
                    </p>
                    <p>{email}</p>
                  </div>
                  {isLive("promotions") && (
                    <>
                      <div className="promo-form">
                        <label className="field">
                          Promotional code (optional)
                          <input
                            value={code}
                            maxLength={32}
                            onChange={(e) => setCode(e.target.value)}
                          />
                        </label>
                        <button
                          className="button outline"
                          onClick={() => {
                            try {
                              quote(state, code);
                              setPromo(code.toUpperCase());
                              setPromoError("");
                            } catch (e) {
                              setPromoError((e as Error).message);
                            }
                          }}
                        >
                          Apply code
                        </button>
                      </div>
                      {promoError && <Notice tone="error">{promoError}</Notice>}
                      {promo && (
                        <Notice tone="success">
                          {promo} applied.{" "}
                          <button
                            className="text-link"
                            onClick={() => {
                              setPromo("");
                              setCode("");
                            }}
                          >
                            Remove
                          </button>
                        </Notice>
                      )}
                    </>
                  )}
                  {changed && (
                    <Notice
                      tone="warning"
                      title={
                        priceChanged || scenario === "price-changed"
                          ? "A price has changed."
                          : "Availability has changed."
                      }
                    >
                      Your current selections and total are shown alongside.
                      Review them before proceeding.{" "}
                      <Link className="text-link" to="/bag">
                        Edit your bag
                      </Link>
                    </Notice>
                  )}
                  <ActionForm
                    submitLabel="Continue to payment"
                    onSubmit={async () => {
                      if (changed && !ack)
                        throw new Error(
                          "Confirm that you reviewed the updated quote.",
                        );
                      if (!address) throw new Error("Add a delivery address.");
                      if (isApiMode) {
                        const items = state.bag.map((l) => ({
                          variantId: l.variantId,
                          qty: l.qty,
                        }));
                        let activeQuote = liveQuote;
                        if (!activeQuote) {
                          const refreshed = await fetchCheckoutQuote(items);
                          activeQuote = refreshed.quote;
                          setLiveQuote(activeQuote);
                        }
                        try {
                          const created = await placeOrder({
                            idempotencyKey: id.current,
                            address,
                            email,
                            expectedTotal: activeQuote.total,
                          });
                          setPendingId(created.id);
                          navigate(
                            isLive("payments")
                              ? `/payment/${created.id}`
                              : `/account/orders/${created.id}`,
                          );
                          return;
                        } catch (err: unknown) {
                          if (
                            err instanceof ApiError &&
                            err.code === "PRICE_CHANGED"
                          ) {
                            const refreshed = await fetchCheckoutQuote(items);
                            setLiveQuote(refreshed.quote);
                            setPriceChanged(true);
                            setAck(false);
                            id.current =
                              "CM-" +
                              crypto.randomUUID().slice(0, 8).toUpperCase();
                            throw new Error(
                              "Item prices changed. Please review the updated total and confirm.",
                            );
                          }
                          throw err;
                        }
                      }
                      const existing = state.orders.find(
                        (o) => o.id === id.current,
                      );
                      if (existing) {
                        setPendingId(existing.id);
                        navigate(`/payment/${existing.id}`);
                        return;
                      }
                      await run({
                        type: "createOrder",
                        id: id.current,
                        address,
                        email,
                        promotion: promo,
                      });
                      setPendingId(id.current);
                      navigate(`/payment/${id.current}`);
                    }}
                  >
                    {changed && (
                      <label className="check-row">
                        <input
                          type="checkbox"
                          required
                          checked={ack}
                          onChange={(e) => setAck(e.target.checked)}
                        />
                        I have reviewed the current total and availability.
                      </label>
                    )}
                    <p className="muted">
                      {isApiMode
                        ? "Your selections will be held for 30 minutes while you complete sandbox payment."
                        : "Your selections will be held for 30 minutes. The next screen simulates a secure hosted payment handoff."}
                    </p>
                  </ActionForm>
                  {pendingId && (
                    <Link className="text-link" to={`/payment/${pendingId}`}>
                      Resume your pending checkout
                    </Link>
                  )}
                </>
              )}
            </div>
            <OrderSummary promotion={promo} liveQuote={liveQuote ?? undefined} />
          </div>
        )}
      </StateBoundary>
    </div>
  );
}
function Countdown({ ends, now }: { ends: number; now: number }) {
  const seconds = Math.max(0, Math.ceil((ends - now) / 1000));
  return (
    <span role="timer">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
export function Payment() {
  const { id } = useParams();
  const { state, run, refreshOrder } = useCommerce();
  const navigate = useNavigate();
  const scenario = useScenario();
  const order = state.orders.find((o) => o.id === id);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<"paid" | "failed" | "pending">("paid");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!isApiMode || !id) return;
    void refreshOrder(id);
  }, [id, refreshOrder]);
  if (!order)
    return (
      <div className="wrap">
        <Empty
          title="We couldn’t find that checkout."
          description="Return to your bag and start a fresh checkout."
          to="/bag"
          action="Back to your bag"
        />
      </div>
    );
  const expired =
    scenario === "expired" ||
    order.status === "cancelled" ||
    (order.reservationEnds !== undefined &&
      order.reservationEnds <= now &&
      order.payment !== "paid");
  const pending = order.payment === "pending" || scenario === "pending";
  const failed = order.payment === "failed" || scenario === "declined";
  async function startHostedPayment() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const res = await startApiPaymentSession(order.id);
      window.location.assign(res.session.checkoutUrl);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  async function pay(result: typeof outcome | "cancelled") {
    setBusy(true);
    setError("");
    try {
      if (isApiMode && result === "cancelled") {
        await run({ type: "cancelOrder", id: order!.id });
        navigate(`/account/orders/${order!.id}`);
        return;
      }
      await run({ type: "payOrder", id: order!.id, outcome: result });
      if (result === "paid") navigate(`/confirmation/${order!.id}`);
      if (result === "cancelled") navigate("/bag?state=payment-cancelled");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap checkout-page">
      <PageHeading
        title={
          expired
            ? "A fresh start."
            : pending
              ? "A little moment, please."
              : "One last step."
        }
        description={
          isApiMode
            ? "Complete payment while your stock hold is active."
            : "A preview of the hosted payment handoff."
        }
      />
      <StateBoundary>
        <div className="checkout-layout">
          <section className="payment-panel">
            <div className="payment-brand">
              <Icon name="lock" />
              <strong>Common checkout</strong>
              <span>{isApiMode ? "Sandbox" : "Simulation"}</span>
            </div>
            <h2>
              {expired
                ? "Your reservation has ended."
                : pending
                  ? "We’re waiting for confirmation."
                  : order.payment === "paid"
                    ? "Your payment is confirmed."
                    : "Ready when you are."}
            </h2>
            {order.payment === "paid" ? (
              <Link to={`/confirmation/${order.id}`} className="button red">
                View confirmation
                <Icon />
              </Link>
            ) : expired ? (
              isApiMode ? (
                <>
                  <p>
                    The stock hold has expired and units were released back to
                    inventory. You can re-add available items from your order
                    details or keep shopping.
                  </p>
                  <Link
                    to={`/account/orders/${order.id}`}
                    className="button red"
                  >
                    View order details
                    <Icon />
                  </Link>
                </>
              ) : (
                <>
                  <p>
                    Your bag is still here. Check availability and review
                    current prices before trying again.
                  </p>
                  <Link to="/bag" className="button red">
                    Return to your bag
                    <Icon />
                  </Link>
                </>
              )
            ) : pending ? (
              <>
                <Notice title="Please don’t place another order.">
                  You can leave this page. The order will show its latest
                  payment status when you return.
                </Notice>
                {isApiMode ? (
                  <>
                    <div className="button-row">
                      <button
                        className="button red"
                        disabled={busy}
                        onClick={startHostedPayment}
                      >
                        {busy ? "Redirecting…" : "Resume hosted checkout"}
                        <Icon name="lock" />
                      </button>
                      <button
                        className="button outline"
                        disabled={busy}
                        onClick={async () => {
                          setError("");
                          const latest = await refreshOrder(order.id);
                          if (latest?.payment === "paid") {
                            navigate(`/confirmation/${order.id}`);
                          }
                        }}
                      >
                        Check payment status
                      </button>
                    </div>
                    {error && <Notice tone="error">{error}</Notice>}
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => pay("cancelled")}
                    >
                      Cancel order
                    </button>
                  </>
                ) : (
                  <ActionForm
                    submitLabel="Check payment status"
                    onSubmit={async () => {
                      await run({ type: "reconcileOrder", id: order.id });
                      navigate(`/confirmation/${order.id}`);
                    }}
                  >
                    <p>
                      This demo resolves the pending test payment when you check
                      its status.
                    </p>
                  </ActionForm>
                )}
                <Link
                  className="text-link"
                  to={
                    state.role === "guest"
                      ? `/guest-order?order=${encodeURIComponent(order.id)}`
                      : `/account/orders/${order.id}`
                  }
                >
                  View pending order
                </Link>
              </>
            ) : (
              <>
                {failed && (
                  <Notice
                    tone="error"
                    title={
                      isApiMode
                        ? "Payment was declined."
                        : "The test payment was declined."
                    }
                  >
                    Your order is unpaid. Retry payment while your reservation
                    is still valid.
                  </Notice>
                )}
                {scenario === "cancelled" && (
                  <Notice tone="warning">
                    Payment was cancelled. You haven’t been charged.
                  </Notice>
                )}
                <p>
                  {isApiMode
                    ? "You will be redirected to our hosted sandbox checkout to complete payment. No card details are stored here."
                    : "A real backend will create a hosted provider session here. This frontend collects no card details."}
                </p>
                <dl className="payment-facts">
                  <div>
                    <dt>Order</dt>
                    <dd>{order.id}</dd>
                  </div>
                  <div>
                    <dt>Reservation remaining</dt>
                    <dd>
                      <Countdown
                        ends={order.reservationEnds || now + 1800000}
                        now={now}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>{money(order.total)}</dd>
                  </div>
                </dl>
                {isApiMode ? (
                  <>
                    {error && <Notice tone="error">{error}</Notice>}
                    <button
                      className="button red"
                      disabled={busy}
                      onClick={startHostedPayment}
                    >
                      {busy ? "Redirecting…" : "Continue to hosted checkout"}
                      <Icon name="lock" />
                    </button>
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => pay("cancelled")}
                    >
                      Cancel order
                    </button>
                  </>
                ) : (
                  <>
                    <fieldset className="test-payment-options">
                      <legend>Choose a demo payment outcome</legend>
                      {[
                        ["paid", "Successful payment"],
                        ["failed", "Declined payment"],
                        ["pending", "Processing payment"],
                      ].map(([v, label]) => (
                        <label key={v}>
                          <input
                            type="radio"
                            name="outcome"
                            value={v}
                            checked={outcome === v}
                            onChange={() => setOutcome(v as typeof outcome)}
                          />
                          {label}
                        </label>
                      ))}
                    </fieldset>
                    {error && <Notice tone="error">{error}</Notice>}
                    <button
                      className="button red"
                      disabled={busy}
                      onClick={() => pay(outcome)}
                    >
                      {busy ? "Processing…" : "Simulate payment"}
                      <Icon name="lock" />
                    </button>
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => pay("cancelled")}
                    >
                      Cancel order
                    </button>
                  </>
                )}
              </>
            )}
          </section>
          <OrderSummary order={order} />
        </div>
      </StateBoundary>
    </div>
  );
}
export function Confirmation() {
  const { id } = useParams();
  const { state, refreshOrder } = useCommerce();
  const order = state.orders.find((o) => o.id === id);

  useEffect(() => {
    if (!isApiMode || !id) return;
    if (
      order &&
      (order.payment === "paid" ||
        order.status === "cancelled" ||
        order.refundStatus !== "none")
    ) {
      return;
    }
    void refreshOrder(id);
    const timer = window.setInterval(() => {
      void refreshOrder(id);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [id, order?.payment, order?.status, order?.refundStatus, refreshOrder]);

  if (isApiMode && order && order.refundStatus !== "none") {
    return (
      <div className="wrap">
        <Empty
          title={
            order.refundStatus === "succeeded"
              ? "Your late payment was refunded."
              : "Reservation expired before payment settled."
          }
          description={
            order.refundStatus === "succeeded"
              ? "Your 30-minute hold had already expired, so we refunded your payment automatically."
              : "Your hold expired before confirmation and the automatic refund needs attention."
          }
          to={`/account/orders/${order.id}`}
          action="View order details"
        />
      </div>
    );
  }

  if (!order || order.payment !== "paid")
    return (
      <div className="wrap">
        <Empty
          title="We’re still checking this order."
          description="A success link alone does not confirm payment. Check your order’s latest status."
          to={order ? `/payment/${order.id}` : "/account/orders"}
          action="Check order status"
        />
      </div>
    );
  return (
    <div className="wrap confirmation-page">
      <section className="order-confirmation">
        <span className="confirmation-icon">
          <Icon name="check" />
        </span>
        <h1>
          Good things.
          <br />
          Coming your way.
        </h1>
        <p>
          {isApiMode ? "Your order " : "Your demo order "}
          <strong>{order.id}</strong> is confirmed. No real money was charged
          and no real goods will be shipped.
        </p>
        <div className="confirmation-items">
          <span>{order.items.reduce((n, l) => n + l.qty, 0)} good finds</span>
          <strong>{money(order.total)}</strong>
        </div>
        <div className="button-row">
          <Link
            to={
              state.role === "guest"
                ? `/guest-order?order=${order.id}`
                : `/account/orders/${order.id}`
            }
            className="button red"
          >
            View your order
            <Icon />
          </Link>
          <Link to="/shop" className="button outline">
            Keep discovering
            <Icon />
          </Link>
        </div>
        {!isApiMode && state.role === "guest" && (
          <p className="small-print">
            Guest proof demonstration: use {order.email} and {order.id}. A
            backend must deliver and verify an order-scoped link.
          </p>
        )}
      </section>
    </div>
  );
}
