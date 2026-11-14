import { useCommerce } from "../../lib/commerce";
import {
  useFilters,
  usePage,
  Heading,
  FilterBar,
  SelectFilter,
  Table,
  text,
  AdminEmpty,
} from "./shared";
import { useState, Fragment } from "react";
import {
  useScenario,
  ProductImage,
  Status,
  Icon,
  ActionForm,
  Field,
} from "../../components/ui";
import { Link } from "react-router-dom";

export function Inventory() {
  const { state, run, notify } = useCommerce();
  const f = useFilters();
  const [adjusting, setAdjusting] = useState("");
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.products
          .flatMap((p) => p.variants.map((v) => ({ p, v })))
          .filter(
            ({ p, v }) =>
              `${p.name} ${v.sku} ${v.color} ${v.size}`
                .toLowerCase()
                .includes(f.query.toLowerCase()) &&
              (f.filter === "all" ||
                (f.filter === "low" && v.stock <= 5) ||
                (f.filter === "out" && v.stock === 0)),
          );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Inventory"
        description="Available units by variant. Every adjustment leaves a reason in the activity log."
      />
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search product, SKU, color, or size"
      >
        <SelectFilter
          label="Stock"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All variants"],
            ["low", "Low stock · 5 or fewer"],
            ["out", "Out of stock"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={[
              "Product / SKU",
              "Variant",
              "Publication",
              "Available",
              "",
            ]}
            label="Variant inventory"
          >
            {page.rows.map(({ p, v }) => (
              <Fragment key={v.id}>
                <tr>
                  <td>
                    <Link
                      className="admin-product-cell"
                      to={`/admin/products/${p.id}`}
                    >
                      <ProductImage image={p.image} alt={p.alt} />
                      <span>
                        <strong>{p.name}</strong>
                        <small>{v.sku}</small>
                      </span>
                    </Link>
                  </td>
                  <td data-label="Variant">
                    {v.color} / {v.size}
                  </td>
                  <td data-label="Publication">
                    <Status value={p.status} />
                  </td>
                  <td data-label="Available">
                    <strong className={v.stock <= 5 ? "admin-danger" : ""}>
                      {v.stock}
                    </strong>
                  </td>
                  <td>
                    <button
                      className="button outline"
                      type="button"
                      aria-expanded={adjusting === v.id}
                      onClick={() =>
                        setAdjusting(adjusting === v.id ? "" : v.id)
                      }
                    >
                      {adjusting === v.id ? "Close" : "Adjust stock"}
                      <Icon name={adjusting === v.id ? "close" : "plus"} />
                    </button>
                  </td>
                </tr>
                {adjusting === v.id && (
                  <tr className="admin-expanded-row">
                    <td colSpan={5}>
                      <ActionForm
                        className="admin-stock-form"
                        submitLabel="Record adjustment"
                        onSubmit={async (data) => {
                          const delta = Number(data.get("delta"));
                          if (delta === 0)
                            throw new Error(
                              "Enter the number of units to add or remove. Zero makes no change.",
                            );
                          await run({
                            type: "adjustStock",
                            productId: p.id,
                            variantId: v.id,
                            delta,
                            reason: text(data, "reason"),
                          });
                          notify(`Stock adjusted for ${v.sku}.`);
                          setAdjusting("");
                        }}
                      >
                        <Field
                          label="Unit adjustment"
                          name="delta"
                          type="number"
                          min={-v.stock}
                          max={100000}
                          hint={`Current: ${v.stock}. Use a minus value to remove units.`}
                        />
                        <Field
                          label="Reason"
                          name="reason"
                          hint="For example, delivery received or damaged stock."
                        />
                      </ActionForm>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title="No variants match this view."
          description="Try a different search or stock filter. Add product variants from the product editor."
        >
          <Link to="/admin/products" className="button outline">
            Go to products
            <Icon />
          </Link>
        </AdminEmpty>
      )}
    </>
  );
}
