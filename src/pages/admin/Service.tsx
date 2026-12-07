import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import {
  useFilters,
  usePage,
  Heading,
  FilterBar,
  Table,
  AdminEmpty,
  SelectFilter,
  AsyncButton,
} from "./shared";
import {
  useScenario,
  date,
  Notice,
  Status,
  Icon,
  ConfirmButton,
} from "../../components/ui";
import { Link } from "react-router-dom";

export function Audit() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.audit.filter((a) =>
          `${a.actor} ${a.action} ${a.detail}`
            .toLowerCase()
            .includes(f.query.toLowerCase()),
        );
  const page = usePage(rows, 15);
  return (
    <>
      <Heading
        title="Activity log"
        description={
          isApiMode
            ? "A read-only audit log of catalogue, inventory, fulfillment, and refund actions."
            : "A read-only history of consequential changes in this demo session."
        }
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search action, team member, or reference"
      />
      {rows.length ? (
        <>
          <Table
            headers={["When", "Who", "Action", "Reference / detail"]}
            label="Management activity history"
          >
            {page.rows.map((a) => (
              <tr key={a.id}>
                <td data-label="When">
                  <time dateTime={a.date}>
                    {date(a.date)}
                    <small className="admin-cell-small">
                      {new Date(a.date).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  </time>
                </td>
                <td data-label="Who">{a.actor}</td>
                <td data-label="Action" className="admin-action-name">
                  {a.action}
                </td>
                <td data-label="Detail" className="admin-wrap-text">
                  {a.detail}
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No activity matches this view."
          description="Product edits, stock adjustments, fulfillment, and refunds are recorded here as you work."
        />
      )}
    </>
  );
}

export function Notifications() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.mail.filter(
          (m) =>
            `${m.subject} ${m.recipient}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" || m.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Email delivery"
        description="Order messages have their own delivery history. A retry never repeats the order action."
      />
      <Notice title="Development inbox">
        Messages are simulated. No email is sent to these recipients.
      </Notice>
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search recipient or subject"
      >
        <SelectFilter
          label="Delivery"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All messages"],
            ["failed", "Failed"],
            ["queued", "Queued"],
            ["sent", "Sent"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={["Message", "Recipient", "Delivery", "Attempts", "Action"]}
            label="Transactional email delivery"
          >
            {page.rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <strong>{m.subject}</strong>
                  <small className="admin-cell-small">{m.id}</small>
                </td>
                <td data-label="Recipient" className="admin-wrap-text">
                  {m.recipient}
                </td>
                <td data-label="Delivery">
                  <Status value={m.status} />
                </td>
                <td data-label="Attempts">{m.attempts} / 5</td>
                <td>
                  {m.status === "failed" ? (
                    m.attempts < 5 ? (
                      <AsyncButton
                        onClick={async () => {
                          await run({ type: "retryMail", id: m.id });
                          notify("Demo email retry succeeded.");
                        }}
                      >
                        Retry delivery
                        <Icon name="mail" />
                      </AsyncButton>
                    ) : (
                      <span className="admin-danger">Retry limit reached</span>
                    )
                  ) : (
                    <span className="admin-muted">
                      {m.status === "queued"
                        ? "Awaiting delivery"
                        : "Delivered"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No messages in this view."
          description="Order confirmations and status messages will appear here with independent delivery status."
        />
      )}
    </>
  );
}

export function Reviews() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.reviews.filter(
          (r) =>
            `${r.title} ${r.body} ${state.products.find((p) => p.id === r.productId)?.name}`
              .toLowerCase()
              .includes(f.query.toLowerCase()) &&
            (f.filter === "all" || r.status === f.filter),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Reviews"
        description="Moderate visibility without changing a customer’s rating or words."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search reviews or products"
      >
        <SelectFilter
          label="Visibility"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All reviews"],
            ["pending", "Pending"],
            ["published", "Published"],
            ["hidden", "Hidden"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <div className="admin-review-list">
            {page.rows.map((r) => (
              <article key={r.id}>
                <div className="admin-review-context">
                  <Link
                    className="text-link"
                    to={`/admin/products/${r.productId}`}
                  >
                    {state.products.find((p) => p.id === r.productId)?.name ||
                      "Unavailable product"}
                    <Icon />
                  </Link>
                  <Status value={r.status} />
                </div>
                <div className="admin-review-content">
                  <span className="admin-rating">
                    <Icon name="star" />
                    {r.rating} / 5
                  </span>
                  <div>
                    <h2>{r.title}</h2>
                    <p>{r.body}</p>
                  </div>
                  <div>
                    {r.status !== "published" && (
                      <AsyncButton
                        onClick={async () => {
                          await run({
                            type: "saveReview",
                            review: { ...r, status: "published" },
                          });
                          notify("Review published.");
                        }}
                      >
                        {r.status === "hidden"
                          ? "Restore review"
                          : "Publish review"}
                        <Icon name="check" />
                      </AsyncButton>
                    )}
                    {r.status !== "hidden" && (
                      <ConfirmButton
                        title="Hide this review?"
                        description="The review will leave the public product page. Its rating and words stay intact in the moderation history."
                        onConfirm={() =>
                          run({
                            type: "saveReview",
                            review: { ...r, status: "hidden" },
                          })
                        }
                      >
                        Hide review
                      </ConfirmButton>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No reviews in this view."
          description="Eligible purchase reviews will appear here for visibility moderation."
        />
      )}
    </>
  );
}
