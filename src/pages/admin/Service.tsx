import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import {
  useFilters,
  usePage,
  Heading,
  FilterBar,
  Table,
  AdminEmpty,
} from "./shared";
import { useScenario, date } from "../../components/ui";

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
