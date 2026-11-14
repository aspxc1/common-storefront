import { useCommerce } from "../../lib/commerce";
import { useState } from "react";
import type { Promotion, Collection } from "../../types";
import {
  useScenario,
  Status,
  Icon,
  ActionForm,
  Field,
  ProductImage,
  money,
} from "../../components/ui";
import { Heading, Table, AsyncButton, AdminEmpty, text, newId } from "./shared";

export function Promotions() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.promotions;
  return (
    <>
      <Heading
        title="Promotions"
        description="Manage the demo store’s single-code percentage offers."
      />
      <div className="admin-split">
        <section>
          {rows.length ? (
            <Table
              headers={["Code", "Discount", "Status", "Actions"]}
              label="Promotional codes"
            >
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.code}</strong>
                  </td>
                  <td data-label="Discount">{p.percent}%</td>
                  <td data-label="Status">
                    <Status value={p.active ? "active" : "inactive"} />
                  </td>
                  <td>
                    <div className="button-row">
                      <button
                        className="button outline"
                        type="button"
                        onClick={() => setEditing(p)}
                      >
                        Edit
                        <Icon name="edit" />
                      </button>
                      <AsyncButton
                        onClick={async () => {
                          await run({
                            type: "savePromotion",
                            promotion: { ...p, active: !p.active },
                          });
                          notify(
                            p.active
                              ? "Promotion paused."
                              : "Promotion activated.",
                          );
                        }}
                      >
                        {p.active ? "Pause" : "Activate"}
                      </AsyncButton>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <AdminEmpty
              title="A little something for your customers."
              description="Create a percentage code and choose when it is active."
            />
          )}
          <p className="admin-footnote">
            The frontend supports one percentage code per order. Date schedules,
            eligibility rules, and usage limits belong to the future promotion
            service.
          </p>
        </section>
        <section className="admin-form-section admin-inline-editor">
          <h2>{editing ? "Edit promotion" : "Add a promotion"}</h2>
          <ActionForm
            key={`${editing?.id || "new"}-${version}`}
            submitLabel={editing ? "Save promotion" : "Add promotion"}
            onSubmit={async (data) => {
              const code = text(data, "code").toUpperCase();
              if (!/^[A-Z0-9-]{3,24}$/.test(code))
                throw new Error(
                  "Use 3–24 letters, numbers, or hyphens for the code.",
                );
              if (
                state.promotions.some(
                  (p) => p.id !== editing?.id && p.code.toUpperCase() === code,
                )
              )
                throw new Error(
                  "This code already exists. Edit the existing promotion.",
                );
              await run({
                type: "savePromotion",
                promotion: {
                  id: editing?.id || newId("promotion"),
                  code,
                  percent: Number(data.get("percent")),
                  active: data.get("active") === "on",
                },
              });
              notify("Promotion saved.");
              setEditing(null);
              setVersion((v) => v + 1);
            }}
          >
            <Field
              name="code"
              label="Promotion code"
              defaultValue={editing?.code}
              hint="For example, COMMON10."
            />
            <Field
              name="percent"
              label="Percentage off"
              type="number"
              min={1}
              max={90}
              defaultValue={editing?.percent || 10}
            />
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editing?.active ?? true}
              />
              <span>Active in the store</span>
            </label>
          </ActionForm>
          {editing && (
            <button
              type="button"
              className="text-link"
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

export function Collections() {
  const { state, run, notify } = useCommerce();
  const [editing, setEditing] = useState<Collection | null>(null);
  const [version, setVersion] = useState(0);
  const scenario = useScenario();
  const rows = scenario === "empty" ? [] : state.collections;
  return (
    <>
      <Heading
        title="Homepage collections"
        description="A small, considered edit. Select published objects and give them an order."
      />
      {rows.length > 0 && (
        <div className="admin-collection-list">
          {rows.map((c) => (
            <article key={c.id}>
              <div className="admin-section-heading">
                <div>
                  <h2>{c.title}</h2>
                  <p>{c.productIds.length} selected products</p>
                </div>
                <Status value={c.active ? "active" : "inactive"} />
              </div>
              <div className="admin-collection-thumbs">
                {c.productIds.slice(0, 6).map((id) => {
                  const p = state.products.find((p) => p.id === id);
                  return p ? (
                    <ProductImage key={id} image={p.image} alt={p.name} />
                  ) : null;
                })}
              </div>
              <div className="button-row">
                <button
                  className="button outline"
                  onClick={() => setEditing(c)}
                >
                  Edit collection
                  <Icon name="edit" />
                </button>
                <AsyncButton
                  onClick={async () => {
                    await run({
                      type: "saveCollection",
                      collection: { ...c, active: !c.active },
                    });
                    notify(
                      c.active ? "Collection hidden." : "Collection published.",
                    );
                  }}
                >
                  {c.active ? "Hide from homepage" : "Show on homepage"}
                </AsyncButton>
              </div>
            </article>
          ))}
        </div>
      )}
      {!rows.length && (
        <AdminEmpty
          title="Make an edit of your own."
          description="Select a few published products to bring together on the homepage."
        />
      )}
      <section
        className="admin-form-section admin-collection-editor"
        id="collection-editor"
      >
        <h2>{editing ? "Edit collection" : "Create a collection"}</h2>
        <CollectionEditor
          key={`${editing?.id || "new"}-${version}`}
          collection={editing}
          onSave={async (collection) => {
            await run({ type: "saveCollection", collection });
            notify("Homepage collection saved.");
            setEditing(null);
            setVersion((v) => v + 1);
          }}
        />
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
    </>
  );
}

function CollectionEditor({
  collection,
  onSave,
}: {
  collection: Collection | null;
  onSave: (c: Collection) => Promise<void>;
}) {
  const { state } = useCommerce();
  const [selected, setSelected] = useState(collection?.productIds || []);
  const [search, setSearch] = useState("");
  const published = state.products.filter((p) => p.status === "published");
  const choices = published.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );
  function move(index: number, delta: number) {
    setSelected((ids) => {
      const next = [...ids];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  }
  return (
    <ActionForm
      submitLabel="Save collection"
      onSubmit={async (data) => {
        if (!selected.length)
          throw new Error("Choose at least one product for this collection.");
        if (selected.some((id) => !published.some((p) => p.id === id)))
          throw new Error(
            "Remove unpublished or archived products before saving.",
          );
        await onSave({
          id: collection?.id || newId("collection"),
          title: text(data, "title"),
          productIds: selected,
          active: data.get("active") === "on",
        });
      }}
    >
      <div className="admin-field-grid">
        <Field
          label="Collection title"
          name="title"
          defaultValue={collection?.title}
        />
        <label className="admin-checkbox">
          <input
            type="checkbox"
            name="active"
            defaultChecked={collection?.active ?? true}
          />
          <span>Show on the homepage</span>
        </label>
      </div>
      <div className="admin-collection-builder">
        <div>
          <h3>Published products</h3>
          <label className="admin-search">
            <span className="sr-only">Find products for the collection</span>
            <Icon name="search" />
            <input
              type="search"
              value={search}
              placeholder="Find a product"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="admin-product-picker">
            {choices.map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(p.id)}
                  onChange={(e) =>
                    setSelected((ids) =>
                      e.target.checked
                        ? [...ids, p.id]
                        : ids.filter((id) => id !== p.id),
                    )
                  }
                />
                <ProductImage image={p.image} alt="" />
                <span>
                  {p.name}
                  <small>{money(p.price)}</small>
                </span>
              </label>
            ))}
            {!choices.length && (
              <p className="admin-muted">
                No published products match this search.
              </p>
            )}
          </div>
        </div>
        <div>
          <h3>
            Display order <span>({selected.length})</span>
          </h3>
          <p className="admin-muted">
            The first object appears first on the homepage.
          </p>
          {selected.length ? (
            <ol className="admin-selected-products">
              {selected.map((id, index) => {
                const p = state.products.find((p) => p.id === id);
                return (
                  <li key={id}>
                    <span>
                      {p?.name || "Unavailable product"}
                      {p?.status !== "published" && (
                        <small className="admin-danger">
                          Remove this unpublished selection.
                        </small>
                      )}
                    </span>
                    <div className="button-row">
                      <button
                        className="icon-button admin-up"
                        type="button"
                        disabled={index === 0}
                        aria-label={`Move ${p?.name || "product"} earlier`}
                        onClick={() => move(index, -1)}
                      >
                        <Icon />
                      </button>
                      <button
                        className="icon-button admin-down"
                        type="button"
                        disabled={index === selected.length - 1}
                        aria-label={`Move ${p?.name || "product"} later`}
                        onClick={() => move(index, 1)}
                      >
                        <Icon />
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Remove ${p?.name || "product"} from collection`}
                        onClick={() =>
                          setSelected((ids) => ids.filter((x) => x !== id))
                        }
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="admin-muted admin-selection-empty">
              Choose products from the list to start your edit.
            </p>
          )}
        </div>
      </div>
    </ActionForm>
  );
}
