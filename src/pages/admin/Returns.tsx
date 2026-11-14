import { useCommerce } from "../../lib/commerce";
import {
  useFilters,
  usePage,
  Heading,
  FilterBar,
  SelectFilter,
  AdminEmpty,
  AsyncButton,
} from "./shared";
import {
  useScenario,
  Icon,
  Status,
  money,
  ConfirmButton,
} from "../../components/ui";
import { Link } from "react-router-dom";
import type { ReturnRequest } from "../../types";
import { useState } from "react";

export function Returns() {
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
