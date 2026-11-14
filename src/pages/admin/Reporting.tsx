import { useCommerce } from "../../lib/commerce";
import { useState, useMemo } from "react";
import { useScenario, Notice, money, date, Icon } from "../../components/ui";
import { Heading, Table, AdminEmpty, SelectFilter } from "./shared";
import { Link } from "react-router-dom";

export function Metrics() {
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
