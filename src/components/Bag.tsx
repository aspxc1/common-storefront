import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCommerce } from "../lib/commerce";
import { quote } from "../lib/engine";
import { isApiMode } from "../lib/features";
import { Empty, Icon, money, Notice, ProductImage } from "./ui";
export function BagContents({ close }: { close?: () => void }) {
  const { state, run, catalogStatus } = useCommerce();
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  async function change(id: string, qty?: number) {
    setPending(id);
    setError("");
    try {
      await run(
        qty === undefined
          ? { type: "bagRemove", id }
          : { type: "bagQuantity", id, qty },
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending("");
    }
  }
  return state.bag.length ? (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="bag-items">
        {state.bag.map((l) => {
          const p = state.products.find((p) => p.id === l.productId);
          const v = p?.variants.find((v) => v.id === l.variantId);
          if (!p) {
            if (isApiMode && catalogStatus !== "ready") return null;
            return (
              <article className="bag-item" key={l.id}>
                <div
                  className="image-fallback bag-item-image"
                  aria-hidden="true"
                >
                  <Icon name="box" />
                </div>
                <div className="bag-item-details">
                  <h3>Unavailable item</h3>
                  <p className="danger">
                    This product is no longer available in the catalog.
                  </p>
                  <p>Qty {l.qty}</p>
                  <button
                    className="icon-button remove-item"
                    aria-label="Remove unavailable item"
                    disabled={pending === l.id}
                    onClick={() => change(l.id)}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              </article>
            );
          }
          return (
            <article className="bag-item" key={l.id}>
              <Link to={`/product/${p.id}`} onClick={close}>
                <ProductImage
                  className="bag-item-image"
                  image={p.image}
                  alt={p.alt}
                />
              </Link>
              <div className="bag-item-details">
                <h3>
                  <Link to={`/product/${p.id}`} onClick={close}>
                    {p.name}
                  </Link>
                </h3>
                <p>
                  {v?.color} / {v?.size}
                </p>
                <strong>{money((v?.price ?? p.price) * l.qty)}</strong>
                {(!v || v.stock < l.qty || p.status !== "published") && (
                  <p className="danger">This selection needs updating.</p>
                )}
                <div className="quantity-control">
                  <button
                    aria-label={`Decrease ${p.name} quantity`}
                    disabled={l.qty <= 1 || pending === l.id}
                    onClick={() => change(l.id, l.qty - 1)}
                  >
                    <Icon name="minus" />
                  </button>
                  <output aria-label={`${p.name} quantity`}>{l.qty}</output>
                  <button
                    aria-label={`Increase ${p.name} quantity`}
                    disabled={
                      l.qty >= Math.min(v?.stock || 0, 9) || pending === l.id
                    }
                    onClick={() => change(l.id, l.qty + 1)}
                  >
                    <Icon name="plus" />
                  </button>
                </div>
                <button
                  className="icon-button remove-item"
                  aria-label={`Remove ${p.name}`}
                  disabled={pending === l.id}
                  onClick={() => change(l.id)}
                >
                  <Icon name="close" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <div className="bag-summary">
        <div className="bag-summary-row">
          <span>Subtotal</span>
          <strong>{money(quote(state).subtotal)}</strong>
        </div>
        <p>
          {quote(state).shipping
            ? isApiMode
              ? "Standard delivery $5. Free from $100."
              : "Sample delivery $5. Free from $100."
            : isApiMode
              ? "Your bag qualifies for free standard delivery."
              : "Your bag qualifies for sample free delivery."}
        </p>
        <Link to="/checkout" onClick={close} className="button red">
          Continue to checkout
          <Icon />
        </Link>
        {close ? (
          <button className="continue-shopping" onClick={close}>
            Keep looking around
          </button>
        ) : (
          <Link className="continue-shopping" to="/shop">
            Keep looking around
          </Link>
        )}
      </div>
    </>
  ) : (
    <Empty
      onAction={close}
      title="Room for something good."
      description="Your bag is empty. Find your next everyday favorite."
    />
  );
}
export function BagDrawer({ children }: { children?: ReactNode }) {
  const { state } = useCommerce();
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const count = state.bag.reduce((n, l) => n + l.qty, 0);
  return (
    <>
      <button
        ref={trigger}
        className="bag-button"
        aria-label={`Open shopping bag, ${count} items`}
        onClick={() => ref.current?.showModal()}
      >
        <Icon name="bag" />
        <span className="bag-label">Bag</span>
        <span className="bag-count">{count}</span>
        {children}
      </button>
      <dialog
        className="bag-dialog"
        ref={ref}
        aria-labelledby="bag-title"
        onClose={() => trigger.current?.focus()}
        onClick={(e) => {
          if (e.target === ref.current) {
            const r = ref.current.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right) ref.current.close();
          }
        }}
      >
        <div className="drawer-heading">
          <h2 id="bag-title">
            Your bag <span>({count})</span>
          </h2>
          <button
            className="icon-button"
            aria-label="Close shopping bag"
            onClick={() => ref.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <BagContents close={() => ref.current?.close()} />
      </dialog>
    </>
  );
}
