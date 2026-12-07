import type { Product, Variant } from "../../types";
import { newId, AdminEmpty, cents, text, Heading } from "./shared";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { Icon, ProductImage, Notice, ConfirmButton } from "../../components/ui";

function blankProduct(category: string): Product {
  return {
    id: newId("product"),
    name: "",
    brand: "",
    category,
    price: 0,
    image: "",
    alt: "",
    colors: [["Natural", "#dedbd0"]],
    new: Date.now(),
    description: "",
    details: "",
    status: "draft",
    variants: [
      {
        id: newId("variant"),
        sku: "",
        color: "Natural",
        size: "One size",
        stock: 0,
      },
    ],
  };
}

async function readLocalImage(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size < 1 ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error("Choose a JPEG, PNG, or WebP image smaller than 5 MB.");
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => b[i] === n);
  const webp =
    String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.slice(8, 12)) === "WEBP";
  if (!(
    (file.type === "image/jpeg" && jpeg) ||
    (file.type === "image/png" && png) ||
    (file.type === "image/webp" && webp)
  ))
    throw new Error(
      "The file contents do not match its image type. Choose another image.",
    );
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be opened. Try another file.");
  });
  const valid =
    bitmap.width >= 100 &&
    bitmap.height >= 100 &&
    bitmap.width <= 8000 &&
    bitmap.height <= 8000;
  bitmap.close();
  if (!valid)
    throw new Error("Use an image between 100 and 8,000 pixels on each side.");
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("The image could not be read. Choose it again."));
    reader.readAsDataURL(file);
  });
}

export function ProductEditor() {
  const { id } = useParams();
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const original = state.products.find((p) => p.id === id);
  const [draft, setDraft] = useState<Product>(() =>
    structuredClone(original || blankProduct(state.categories[0]?.id || "")),
  );
  const [price, setPrice] = useState(() =>
    original ? (original.price / 100).toFixed(2) : "",
  );
  const [busy, setBusy] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [error, setError] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const mediaRequest = useRef(0);
  useEffect(() => {
    if (original) {
      setDraft(structuredClone(original));
      setPrice((original.price / 100).toFixed(2));
    }
    setSaved(false);
  }, [id, original?.id]);
  useEffect(() => {
    if (!id && !draft.category && state.categories[0]) {
      setDraft((p) =>
        p.category ? p : { ...p, category: state.categories[0].id },
      );
    }
  }, [id, draft.category, state.categories]);
  if (id && !original)
    return (
      <AdminEmpty
        title="This product could not be found."
        description={
          isApiMode
            ? "It may have been removed or the URL may be incorrect."
            : "It may have been removed from this demo session."
        }
      >
        <Link className="button red" to="/admin/products">
          Back to products
          <Icon />
        </Link>
      </AdminEmpty>
    );
  function update<K extends keyof Product>(key: K, value: Product[K]) {
    setDraft((p) => ({ ...p, [key]: value }));
    setSaved(false);
  }
  function updateVariant(
    index: number,
    key: keyof Variant,
    value: string | number,
  ) {
    setDraft((p) => ({
      ...p,
      variants: p.variants.map((v, i) =>
        i === index ? { ...v, [key]: value } : v,
      ),
    }));
    setSaved(false);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const submitter = (e.nativeEvent as SubmitEvent)
        .submitter as HTMLButtonElement | null;
      const status =
        submitter?.value === "published" ? "published" : draft.status;
      const data = new FormData(e.currentTarget);
      const colorNames = [
        ...new Set(draft.variants.map((v) => v.color.trim())),
      ];
      const product: Product = {
        ...draft,
        name: draft.name.trim(),
        brand: draft.brand.trim(),
        price: cents(price),
        status,
        variants: draft.variants.map((v) => {
          const override = text(data, `variant-price-${v.id}`);
          return {
            ...v,
            sku: v.sku.trim(),
            color: v.color.trim(),
            size: v.size.trim(),
            price: override ? cents(override) : undefined,
          };
        }),
        colors: colorNames.map(
          (name) =>
            [
              name,
              draft.colors.find((c) => c[0] === name)?.[1] || "#dedbd0",
            ] as [string, string],
        ),
        sizes: [...new Set(draft.variants.map((v) => v.size.trim()))],
      };
      if (
        !product.category ||
        !state.categories.some((c) => c.id === product.category)
      )
        throw new Error("Choose an existing department.");
      if (!product.brand) throw new Error("Add the brand or maker name.");
      if (product.variants.some((v) => !v.color.trim() || !v.size.trim()))
        throw new Error(
          "Every variant needs a color and size. Use “One size” when appropriate.",
        );
      if (status === "published" && !draft.alt.trim())
        throw new Error("Add descriptive image text before publishing.");
      await run({ type: "saveProduct", product });
      setDraft(product);
      setSaved(true);
      notify(
        status === "published"
          ? isApiMode
            ? "Product published."
            : "Product published in the demo store."
          : "Product saved.",
      );
      if (!id) navigate(`/admin/products/${product.id}`, { replace: true });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The product could not be saved. Try again.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const mediaOptions = [
    ...new Map(
      state.products
        .filter((p) => p.image && !p.image.startsWith("data:"))
        .map((p) => [p.image, p]),
    ).values(),
  ];
  return (
    <>
      <Heading
        title={id ? "Edit product" : "Add a product"}
        description={
          id
            ? draft.name || "Every detail, considered."
            : "Start with the essentials. Keep it a draft until everything is ready."
        }
      >
        <Link className="text-link" to="/admin/products">
          Back to products
          <Icon />
        </Link>
      </Heading>
      <form className="admin-product-editor" onSubmit={save} aria-busy={busy}>
        <div className="admin-editor-main">
          <section className="admin-form-section">
            <h2>Product details</h2>
            <div className="admin-field-grid">
              <label className="field admin-full">
                <span>Product name</span>
                <input
                  required
                  maxLength={140}
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Brand or maker</span>
                <input
                  required
                  maxLength={80}
                  value={draft.brand}
                  onChange={(e) => update("brand", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Department</span>
                <select
                  required
                  value={draft.category}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Price in USD</span>
                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  required
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    setSaved(false);
                  }}
                />
                <small>
                  Base price. A variant can have its own price below.
                </small>
              </label>
              <label className="field">
                <span>
                  Product badge <small>(optional)</small>
                </span>
                <input
                  maxLength={40}
                  value={draft.badge || ""}
                  onChange={(e) => update("badge", e.target.value)}
                />
              </label>
              <label className="field admin-full">
                <span>Description</span>
                <textarea
                  rows={4}
                  required={draft.status === "published"}
                  maxLength={2000}
                  value={draft.description}
                  onChange={(e) => update("description", e.target.value)}
                />
                <small>Describe the object in a few useful sentences.</small>
              </label>
              <label className="field admin-full">
                <span>
                  Materials, dimensions & details <small>(optional)</small>
                </span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={draft.details}
                  onChange={(e) => update("details", e.target.value)}
                />
              </label>
            </div>
          </section>
          <section className="admin-form-section">
            <div className="admin-section-heading">
              <div>
                <h2>Variants & stock</h2>
                <p>Each combination needs its own unique SKU.</p>
              </div>
              <button
                type="button"
                className="button outline"
                onClick={() =>
                  update("variants", [
                    ...draft.variants,
                    {
                      id: newId("variant"),
                      sku: "",
                      color: draft.variants[0]?.color || "Natural",
                      size: "One size",
                      stock: 0,
                    },
                  ])
                }
              >
                Add variant
                <Icon name="plus" />
              </button>
            </div>
            <div className="admin-variant-list">
              {draft.variants.map((v, i) => (
                <fieldset key={v.id} className="admin-variant">
                  <legend>Variant {i + 1}</legend>
                  <label className="field">
                    <span>SKU</span>
                    <input
                      required
                      maxLength={60}
                      value={v.sku}
                      onChange={(e) => updateVariant(i, "sku", e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Color</span>
                    <input
                      required
                      maxLength={40}
                      value={v.color}
                      onChange={(e) =>
                        updateVariant(i, "color", e.target.value)
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Size</span>
                    <input
                      required
                      maxLength={30}
                      value={v.size}
                      onChange={(e) => updateVariant(i, "size", e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Available units</span>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="1"
                      required
                      value={v.stock}
                      onChange={(e) =>
                        updateVariant(i, "stock", Number(e.target.value))
                      }
                    />
                  </label>
                  <label className="field">
                    <span>
                      Price in USD <small>(optional)</small>
                    </span>
                    <input
                      name={`variant-price-${v.id}`}
                      type="number"
                      min="0.01"
                      max="100000"
                      step="0.01"
                      placeholder="Base price"
                      defaultValue={
                        v.price === undefined ? "" : (v.price / 100).toFixed(2)
                      }
                      onChange={() => setSaved(false)}
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={draft.variants.length === 1}
                    aria-label={`Remove variant ${i + 1}`}
                    onClick={() =>
                      update(
                        "variants",
                        draft.variants.filter((x) => x.id !== v.id),
                      )
                    }
                  >
                    <Icon name="close" />
                  </button>
                </fieldset>
              ))}
            </div>
            <div className="admin-swatch-editors">
              {[
                ...new Set(
                  draft.variants.map((v) => v.color.trim()).filter(Boolean),
                ),
              ].map((name) => (
                <label className="field" key={name}>
                  <span>{name} swatch</span>
                  <input
                    type="color"
                    value={
                      draft.colors.find((c) => c[0] === name)?.[1] || "#dedbd0"
                    }
                    onChange={(e) =>
                      update("colors", [
                        ...draft.colors.filter((c) => c[0] !== name),
                        [name, e.target.value],
                      ])
                    }
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
        <aside className="admin-editor-aside">
          <section className="admin-form-section">
            <h2>Product image</h2>
            {draft.image ? (
              <div className="admin-image-preview">
                <ProductImage
                  key={draft.image}
                  image={draft.image}
                  alt={draft.alt || "Product image preview"}
                />
              </div>
            ) : (
              <div className="admin-image-empty">
                <Icon name="box" />
                <span>No image selected</span>
              </div>
            )}
            <label className="field">
              <span>
                {isApiMode
                  ? "Choose from the image library"
                  : "Choose from the demo library"}
              </span>
              <select
                value={draft.image.startsWith("data:") ? "local" : draft.image}
                onChange={(e) => {
                  if (e.target.value !== "local")
                    update("image", e.target.value);
                }}
              >
                <option value="">Select an image</option>
                {draft.image.startsWith("data:") && (
                  <option value="local">Your selected image</option>
                )}
                {mediaOptions.map((p) => (
                  <option value={p.image} key={p.image}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {!isApiMode && (
              <label className="field">
                <span>Or choose a local image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={mediaBusy || busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    const request = ++mediaRequest.current;
                    setMediaError("");
                    if (!file) return;
                    setMediaBusy(true);
                    try {
                      const image = await readLocalImage(file);
                      if (request === mediaRequest.current)
                        update("image", image);
                    } catch (e) {
                      if (request === mediaRequest.current)
                        setMediaError(
                          e instanceof Error
                            ? e.message
                            : "Choose another image.",
                        );
                    } finally {
                      if (request === mediaRequest.current) setMediaBusy(false);
                    }
                  }}
                />
                <small>
                  JPEG, PNG, or WebP · up to 5 MB. Preview stays in this
                  session; no file is uploaded.
                </small>
              </label>
            )}
            {mediaBusy && (
              <p className="admin-muted" role="status">
                Checking image…
              </p>
            )}
            {mediaError && <Notice tone="error">{mediaError}</Notice>}
            <label className="field">
              <span>Descriptive image text</span>
              <textarea
                rows={3}
                maxLength={240}
                value={draft.alt}
                onChange={(e) => update("alt", e.target.value)}
              />
              <small>
                Describe the object and any meaningful visual detail.
              </small>
            </label>
          </section>
          <section className="admin-form-section">
            <h2>Publication</h2>
            <label className="field">
              <span>Product status</span>
              <select
                value={draft.status}
                onChange={(e) =>
                  update("status", e.target.value as Product["status"])
                }
              >
                <option value="draft">Draft — hidden from the store</option>
                <option value="published">
                  Published — visible in the store
                </option>
                {original?.status === "archived" && (
                  <option value="archived">
                    Archived — unavailable to buy
                  </option>
                )}
              </select>
            </label>
            <p className="admin-muted">
              Publishing needs a name, price, image, description, and valid
              variants. Archiving keeps past order details intact.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            {saved && <Notice tone="success">Your changes are saved.</Notice>}
            <div className="admin-save-actions">
              <button
                type="submit"
                className="button red"
                disabled={busy || mediaBusy}
              >
                {busy ? "Saving…" : "Save product"}
                <Icon name="check" />
              </button>
              {draft.status !== "published" && (
                <button
                  type="submit"
                  name="publication"
                  value="published"
                  className="button outline"
                  disabled={busy || mediaBusy}
                >
                  Save & publish
                  <Icon name="arrow" />
                </button>
              )}
            </div>
          </section>
        </aside>
      </form>
      {original && original.status !== "archived" && (
        <section className="admin-archive">
          <div>
            <h2>Take it off the shelf</h2>
            <p>
              Archive this product to stop new purchases. It can be published
              again later.
            </p>
          </div>
          <ConfirmButton
            danger
            title="Archive this product?"
            description="It will no longer be available in the store. Existing orders keep their original details. Unsaved edits are not included."
            onConfirm={async () => {
              await run({
                type: "saveProduct",
                product: { ...original, status: "archived" },
              });
              notify("Product archived.");
              navigate("/admin/products?filter=archived");
            }}
          >
            Archive product
          </ConfirmButton>
        </section>
      )}
    </>
  );
}
