import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode, isLive } from "../../lib/features";
import {
  ActionForm,
  ConfirmButton,
  Empty,
  Field,
  Icon,
  Notice,
  ProductImage,
  Status,
  date,
  money,
  useScenario,
} from "../../components/ui";
import type { Order } from "../../types";
import {
  AddressText,
  AsyncAction,
  SectionTitle,
  cancellationStatus,
  value,
} from "./shared";

export function OrderRow({ order }: { order: Order }) {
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

export function OrderList() {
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

export function OrderDetails() {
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

export function OrderView({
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
          {isApiMode
            ? "We’re waiting for payment confirmation. Don’t pay again while this is being checked."
            : "We’re waiting for the simulated payment result. Don’t pay again while this is being checked."}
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
            ? "Your reservation has expired; review your items again."
            : "Try the payment step again while your reservation is active."}
        </Notice>
      )}
      {reservationExpired &&
        !["paid", "refunded"].includes(order.payment) &&
        order.status !== "cancelled" && (
          <Notice tone="warning" title="Your reservation has expired">
            {isApiMode ? (
              "Your 30-minute reservation expired and the stock was released. Add available items below to start a new checkout."
            ) : (
              <>
                Return to your bag for a fresh availability and price check.
                <Link className="text-link" to="/checkout">
                  Review your bag
                  <Icon />
                </Link>
              </>
            )}
          </Notice>
        )}
      {isLive("returns") && ["requested", "approved"].includes(cancellation) && (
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
      {isLive("returns") && cancellation === "declined" && (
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
          {isApiMode
            ? "This is the confirmed refund amount."
            : "This is the confirmed simulated refund amount."}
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
                  {!guest && isLive("reviews") && order.status === "delivered" && (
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
                    {isApiMode
                      ? "Sandbox tracking reference — no external carrier connection."
                      : "Illustrative tracking in this preview; no carrier connection."}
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
              {isApiMode
                ? "Saved with this order."
                : "Saved with this order. Editing your profile won’t change it."}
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
            description={
              isApiMode
                ? "Your reserved items will be released back to available stock."
                : "Your reserved items will be released. The items in your bag will stay there for another time."
            }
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
        {!guest && isLive("returns") && order.status === "delivered" && !returnRequest && (
          <Link
            className="button outline"
            to={`/account/returns?order=${order.id}`}
          >
            Start a return
            <Icon name="return" />
          </Link>
        )}
        {!guest && isLive("returns") && returnRequest && (
          <Link className="text-link" to="/account/returns">
            View return · {returnRequest.status}
            <Icon />
          </Link>
        )}
      </div>
      {reorderResult && (
        <Notice>
          {reorderResult}
          <Link className="text-link" to="/bag">
            Review your bag
            <Icon />
          </Link>
        </Notice>
      )}
      {!guest &&
        isLive("returns") &&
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
