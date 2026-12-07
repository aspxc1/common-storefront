import { useCommerce } from "../../lib/commerce";
import { isApiMode, isLive, type FeatureKey } from "../../lib/features";
import { Heading, AdminEmpty } from "./shared";
import { Link } from "react-router-dom";
import { Icon, money } from "../../components/ui";
import { OrderTable } from "./Orders";

export function Overview() {
  const { state } = useCommerce();
  const paid = state.orders.filter(
    (o) => o.payment === "paid" || o.payment === "refunded",
  );
  const captured = paid.reduce((t, o) => t + o.total, 0);
  const refunded = paid.reduce((t, o) => t + o.refunded, 0);
  const low = state.products
    .filter((p) => p.status === "published")
    .flatMap((p) =>
      p.variants.filter((v) => v.stock <= 5).map((v) => ({ p, v })),
    );
  const ready = state.orders.filter(
    (o) => ["paid", "packing"].includes(o.status) && o.refundStatus === "none",
  );
  const waiting = state.orders.filter(
    (o) =>
      o.payment === "pending" ||
      o.refundStatus === "pending" ||
      o.refundStatus === "failed",
  );
  const returns = state.returns.filter(
    (r) => !["declined", "refunded"].includes(r.status),
  );
  const failed = state.mail.filter((m) => m.status === "failed");
  const allTasks: {
    to: string;
    title: string;
    description: string;
    count: number;
    feature?: FeatureKey;
  }[] = [
    {
      to: "orders",
      title: "Orders to prepare",
      description: "Paid and ready for the next step.",
      count: ready.length,
    },
    {
      to: "orders?filter=attention",
      title: "Payments & refunds to review",
      description: "Unresolved money movements block shipping.",
      count: waiting.length,
    },
    {
      to: "returns",
      title: "Open return cases",
      description: "Decisions, physical receipt, and refunds.",
      count: returns.length,
      feature: "returns",
    },
    {
      to: "notifications",
      title: "Emails to retry",
      description: "Delivery issues never change an order.",
      count: failed.length,
      feature: "notifications",
    },
  ];
  const tasks = allTasks.filter((t) => !t.feature || isLive(t.feature));
  return (
    <>
      <Heading
        title="Store overview"
        description="The details that need your attention, all in one place."
      >
        <Link to="/admin/products/new" className="button red">
          Add a product
          <Icon name="plus" />
        </Link>
      </Heading>
      <div className="admin-stat-strip">
        <div>
          <span>Net sandbox sales</span>
          <strong>{money(captured - refunded)}</strong>
        </div>
        <div>
          <span>Captured orders</span>
          <strong>{paid.length}</strong>
        </div>
        <div>
          <span>Published products</span>
          <strong>
            {state.products.filter((p) => p.status === "published").length}
          </strong>
        </div>
        {isLive("metrics") && (
          <Link className="text-link" to="/admin/metrics">
            View definitions & metrics
            <Icon />
          </Link>
        )}
      </div>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Keep things moving.</h2>
          <span>{isApiMode ? "Live database state" : "Live demo state"}</span>
        </div>
        <div className="admin-task-list">
          {tasks.map((task) => (
            <Link to={`/admin/${task.to}`} key={task.title}>
              <div>
                <h3>{task.title}</h3>
                <p>{task.description}</p>
              </div>
              <strong>{task.count}</strong>
              <Icon />
            </Link>
          ))}
        </div>
      </section>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Recent orders</h2>
          <Link className="text-link" to="/admin/orders">
            All orders
            <Icon />
          </Link>
        </div>
        {state.orders.length ? (
          <OrderTable orders={state.orders.slice(0, 5)} />
        ) : (
          <AdminEmpty
            title="The order desk is clear."
            description="New sandbox purchases will appear here after checkout."
          />
        )}
      </section>
      <section className="admin-section">
        <div className="admin-section-heading">
          <h2>Stock to keep an eye on</h2>
          <Link className="text-link" to="/admin/inventory?filter=low">
            Manage inventory
            <Icon />
          </Link>
        </div>
        {low.length ? (
          <div className="admin-simple-list">
            {low.slice(0, 5).map(({ p, v }) => (
              <Link
                key={v.id}
                to={`/admin/inventory?q=${encodeURIComponent(v.sku)}`}
              >
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {v.sku} · {v.color} / {v.size}
                  </small>
                </span>
                <span className={v.stock === 0 ? "admin-danger" : ""}>
                  {v.stock} available
                </span>
                <Icon />
              </Link>
            ))}
          </div>
        ) : (
          <p className="admin-muted">
            Every published variant has more than five units available.
          </p>
        )}
      </section>
    </>
  );
}
