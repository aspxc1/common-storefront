import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import {
  ActionForm,
  Empty,
  Field,
  Icon,
  Notice,
  ProductImage,
  Status,
  date,
  money,
} from "../../components/ui";
import type { ReturnRequest } from "../../types";
import { SectionTitle, cancellationStatus, value } from "./shared";

export function Returns() {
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
