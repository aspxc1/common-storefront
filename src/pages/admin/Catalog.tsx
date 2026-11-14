import { useCommerce } from "../../lib/commerce";
import {
  useFilters,
  usePage,
  Heading,
  FilterBar,
  SelectFilter,
  Table,
  stock,
  AdminEmpty,
  text,
} from "./shared";
import {
  useScenario,
  Icon,
  ProductImage,
  money,
  Status,
  ActionForm,
  Field,
} from "../../components/ui";
import { Link } from "react-router-dom";
import { useState } from "react";
import type { Category } from "../../types";

export function Products() {
  const { state } = useCommerce();
  const f = useFilters();
  const scenario = useScenario();
  const rows =
    scenario === "empty"
      ? []
      : state.products.filter(
          (p) =>
            (f.filter === "all" || p.status === f.filter) &&
            `${p.name} ${p.brand} ${p.variants.map((v) => v.sku).join(" ")}`
              .toLowerCase()
              .includes(f.query.toLowerCase()),
        );
  const page = usePage(rows);
  return (
    <>
      <Heading
        title="Products"
        description="Considered objects, with every detail in order."
      >
        <Link to="/admin/products/new" className="button red">
          Add a product
          <Icon name="plus" />
        </Link>
      </Heading>
      <FilterBar
        query={f.query}
        onQuery={(v) => f.set("q", v)}
        placeholder="Search products, brands, or SKUs"
      >
        <SelectFilter
          label="Publication"
          value={f.filter}
          onChange={(v) => f.set("filter", v)}
          options={[
            ["all", "All products"],
            ["published", "Published"],
            ["draft", "Drafts"],
            ["archived", "Archived"],
          ]}
        />
      </FilterBar>
      {rows.length ? (
        <>
          <Table
            headers={[
              "Product",
              "Department",
              "Price",
              "Available",
              "Publication",
              "",
            ]}
            label="Product catalogue"
          >
            {page.rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link
                    className="admin-product-cell"
                    to={`/admin/products/${p.id}`}
                  >
                    <ProductImage image={p.image} alt={p.alt} />
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.brand} · {p.variants.length} variant
                        {p.variants.length !== 1 ? "s" : ""}
                      </small>
                    </span>
                  </Link>
                </td>
                <td data-label="Department">
                  {state.categories.find((c) => c.id === p.category)?.short ||
                    p.category}
                </td>
                <td data-label="Price">{money(p.price)}</td>
                <td data-label="Available">{stock(p)} units</td>
                <td data-label="Publication">
                  <Status value={p.status} />
                </td>
                <td>
                  <Link
                    to={`/admin/products/${p.id}`}
                    className="text-link"
                    aria-label={`Edit ${p.name}`}
                  >
                    Edit
                    <Icon name="edit" />
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
          {page.footer}
        </>
      ) : (
        <AdminEmpty
          title={
            f.query || f.filter !== "all"
              ? "No products match this view."
              : "Your next good find starts here."
          }
          description={
            f.query || f.filter !== "all"
              ? "Try another search or publication filter."
              : "Add a product, its variants, and an image. Save a draft before it goes into the store."
          }
        >
          <Link to="/admin/products/new" className="button red">
            Add a product
            <Icon name="plus" />
          </Link>
        </AdminEmpty>
      )}
    </>
  );
}

export function Categories() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Category | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.categories;
  return (
    <>
      <Heading
        title="Departments"
        description="A clear home for every object in the store."
      />
      <div className="admin-split">
        <section>
          {rows.length ? (
            <div className="admin-category-list">
              {rows.map((c) => (
                <article key={c.id}>
                  <div>
                    <h2>{c.label}</h2>
                    <p>{c.sub}</p>
                    <small>
                      {state.products.filter((p) => p.category === c.id).length}{" "}
                      products · /{c.id}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="button outline"
                    onClick={() => setEditing(c)}
                  >
                    Edit
                    <Icon name="edit" />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <AdminEmpty
              title="Make room for your catalogue."
              description="Add a department before assigning your products."
            />
          )}
        </section>
        <section className="admin-form-section admin-inline-editor">
          <h2>{editing ? "Edit department" : "Add a department"}</h2>
          <ActionForm
            key={`${editing?.id || "new"}-${version}`}
            submitLabel={editing ? "Save department" : "Add department"}
            success="Department saved."
            onSubmit={async (data) => {
              const label = text(data, "label");
              const category: Category = {
                id: editing?.id || text(data, "id"),
                label,
                short: text(data, "short"),
                sub: text(data, "sub"),
                icon: editing?.icon || "box",
              };
              if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(category.id))
                throw new Error(
                  "Use letters, numbers, and hyphens for the department ID.",
                );
              if (
                !editing &&
                state.categories.some(
                  (c) => c.id.toLowerCase() === category.id.toLowerCase(),
                )
              )
                throw new Error(
                  "This department ID is already in use. Choose another.",
                );
              if (!category.short)
                throw new Error("Add a short navigation name.");
              await run({ type: "saveCategory", category });
              notify("Department saved.");
              setEditing(null);
              setVersion((v) => v + 1);
            }}
          >
            <Field
              label="Department name"
              name="label"
              defaultValue={editing?.label}
            />
            <Field
              label="Short navigation name"
              name="short"
              defaultValue={editing?.short}
            />
            <Field
              label="Description"
              name="sub"
              defaultValue={editing?.sub}
              required={false}
            />
            {!editing && (
              <Field
                label="Department ID"
                name="id"
                hint="Stable URL-friendly ID, for example Outdoor."
                pattern="[A-Za-z0-9][A-Za-z0-9-]*"
              />
            )}
            {editing && (
              <p className="admin-muted">
                The ID stays “{editing.id}” so existing product assignments keep
                working.
              </p>
            )}
          </ActionForm>
          {editing && (
            <button
              className="text-link"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel editing
            </button>
          )}
        </section>
      </div>
    </>
  );
}
