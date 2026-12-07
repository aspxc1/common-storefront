import type { Order } from "../../types";
import {
  Table,
  useFilters,
  usePage,
  Heading,
  FilterBar,
  SelectFilter,
  AdminEmpty,
  AsyncButton,
  text,
  cents,
} from "./shared";
import { Link, useParams } from "react-router-dom";
import {
  date,
  Status,
  money,
  Icon,
  useScenario,
  ConfirmButton,
  Notice,
  ProductImage,
  ActionForm,
  Field,
} from "../../components/ui";
import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import { useState } from "react";

export function OrderTable({ orders }: { orders: Order[] }) {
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

export function Orders() {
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

export function OrderDetail() {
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
          {isApiMode
            ? "No money or stock has been restored. Retry reconciliation below to process the refund."
            : "No money or stock has been restored. Review the failed request, then confirm a successful sandbox outcome below."}
        </Notice>
      )}
      {o.payment === "pending" && (
        <Notice tone="warning" title="Payment needs reconciliation">
          {isApiMode
            ? "Payment is awaiting provider webhook confirmation before this order can be prepared."
            : "The provider outcome is pending. Check the simulated result before preparing this order."}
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
                      hint={
                        isApiMode
                          ? "For example, Sandbox Carrier · TRK-1048. Recorded internally with no external carrier call."
                          : "For example, Demo carrier · DEMO-1048. No carrier request is made."
                      }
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
            <p className="admin-muted">
              {isApiMode
                ? "Order contact and delivery snapshot."
                : "Synthetic demo contact details."}
            </p>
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
            {!isApiMode && o.payment === "pending" && (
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
                onClick={async () => {
                  await run({ type: "reconcileOrder", id: o.id });
                  if (isApiMode) notify("Failed refund reconciled.");
                }}
              >
                {isApiMode ? "Retry failed refund" : "Review failed refund"}
                <Icon name="return" />
              </AsyncButton>
            )}
            {isApiMode ? (
              o.payment === "paid" &&
              o.total > o.refunded &&
              o.refundStatus === "none" &&
              !cancellation ? (
                ["paid", "packing"].includes(o.status) ? (
                  <RefundEditor
                    key={`${o.id}-${o.refunded}-${o.refundStatus}`}
                    order={o}
                  />
                ) : (
                  <p className="admin-muted">
                    Full refunds in store management apply to unshipped orders
                    only.
                  </p>
                )
              ) : null
            ) : (
              <>
                {o.payment === "paid" &&
                  o.total > o.refunded &&
                  !cancellation && (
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
              </>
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
  if (isApiMode) {
    return (
      <div className="admin-refund-editor">
        <h3>Issue a full refund</h3>
        <p className="admin-muted">
          Issues a full sandbox refund of {money(o.total)} and restores order
          stock once.
        </p>
        <ConfirmButton
          danger
          title="Confirm full sandbox refund?"
          description={`Refunds ${money(o.total)} and restores unshipped stock once. No real money moves.`}
          onConfirm={async () => {
            await run({
              type: "refundOrder",
              id: o.id,
              amount: o.total,
              outcome: "succeeded",
            });
            notify("Full refund recorded.");
          }}
        >
          Issue full refund
        </ConfirmButton>
      </div>
    );
  }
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
