import {
  useEffect,
  cloneElement,
  isValidElement,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
export const date = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
const paths: Record<string, string> = {
  clothing: "m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c0 4-8 4-8 0Z",
  headphones: "M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h5v-7H4Zm16 0h1v7h-5v-7h4Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  close: "m6 6 12 12M6 18 18 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "m5 12 4 4L19 6",
  search: "M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  bag: "M5 7h14l1 14H4L5 7ZM8 8V6a4 4 0 0 1 8 0v2",
  heart:
    "M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z",
  user: "M20 21v-2a8 8 0 0 0-16 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  menu: "M3 6h18M3 12h18M3 18h18",
  box: "m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7.5 4.5l9 5",
  truck:
    "M1 5h13v12H1V5Zm13 5h5l3 4v3h-8M8 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
  return: "M8 7H4V3M4 7a9 9 0 1 1-1 10M12 7v5l4 2",
  lock: "M5 10h14v12H5V10Zm3 0V6a4 4 0 0 1 8 0v4",
  edit: "m15 4 5 5M4 20l4-1L21 6l-5-5L3 14l1 6",
  alert: "M12 3 1 21h22L12 3Zm0 5v6m0 3v1",
  home: "m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7",
  filter: "M4 7h16M4 17h16M8 4v6m8 4v6",
  star: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6",
  mail: "M2 4h20v16H2V4Zm0 0 10 9L22 4",
  northeast: "M5 19 19 5M5 5h14v14",
};
export function Icon({ name = "arrow" }: { name?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name] || paths.arrow} />
    </svg>
  );
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div className="breadcrumbs">
        <Link to="/home">Home</Link>
        <span>/</span>
        <span>{title}</span>
      </div>
      <div className="heading-row">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
export function Notice({
  children,
  tone = "info",
  title,
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success" | "warning";
  title?: string;
}) {
  return (
    <div
      className={`notice ${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon
        name={tone === "success" ? "check" : tone === "info" ? "lock" : "alert"}
      />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}
export function Empty({
  title = "Nothing here yet.",
  description = "Your next good find is waiting.",
  to = "/shop",
  action = "Explore the store",
  icon = "bag",
  onAction,
}: {
  title?: string;
  description?: string;
  to?: string;
  action?: string;
  icon?: string;
  onAction?: () => void;
}) {
  return (
    <section className="empty-state">
      <Icon name={icon} />
      <h2>{title}</h2>
      <p>{description}</p>
      <Link className="button red" to={to} onClick={onAction}>
        {action}
        <Icon />
      </Link>
    </section>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`status status-${value.toLowerCase().replaceAll(" ", "-")}`}
    >
      <span aria-hidden="true" />
      {value.replaceAll("-", " ")}
    </span>
  );
}
export function Field({
  label,
  name,
  type = "text",
  defaultValue,
  required = true,
  children,
  hint,
  min,
  max,
  pattern,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  children?: ReactNode;
  hint?: string;
  min?: number;
  max?: number;
  pattern?: string;
}) {
  const id = `field-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {!required && <small> (optional)</small>}
      </label>
      {(isValidElement<Record<string, unknown>>(children)
        ? cloneElement(children, {
            id,
            name,
            required,
            "aria-describedby": hint ? `${id}-hint` : undefined,
          })
        : children) || (
        <input
          id={id}
          name={name}
          type={type}
          defaultValue={defaultValue}
          required={required}
          min={min}
          max={max}
          pattern={pattern}
          aria-describedby={hint ? `${id}-hint` : undefined}
          maxLength={type === "password" ? 128 : 500}
          autoComplete={type === "password" ? "new-password" : undefined}
        />
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
export function ActionForm({
  children,
  onSubmit,
  submitLabel = "Save changes",
  success,
  className = "",
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => Promise<void> | void;
  submitLabel?: string;
  success?: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setPending(true);
    setDone(false);
    setError("");
    try {
      await onSubmit(data);
      setDone(true);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className={`action-form ${className}`}
      aria-busy={pending}
    >
      {children}
      {error && <Notice tone="error">{error}</Notice>}
      {done && success && <Notice tone="success">{success}</Notice>}
      <button className="button red" disabled={pending} type="submit">
        {pending ? "Saving…" : submitLabel}
        <Icon name={done ? "check" : "arrow"} />
      </button>
    </form>
  );
}
export function ConfirmButton({
  children,
  title,
  description,
  onConfirm,
  danger = false,
}: {
  children: ReactNode;
  title: string;
  description: string;
  onConfirm: () => Promise<void> | void;
  danger?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        className={`button outline ${danger ? "danger" : ""}`}
        ref={trigger}
        onClick={() => {
          setError("");
          ref.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog
        className="confirm-dialog"
        ref={ref}
        onClose={() => trigger.current?.focus()}
        aria-label={title}
      >
        <h2>{title}</h2>
        <p>{description}</p>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="button-row">
          <button
            className="button outline"
            type="button"
            disabled={pending}
            onClick={() => ref.current?.close()}
          >
            Keep as is
          </button>
          <button
            type="button"
            className="button red"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
                ref.current?.close();
              } catch (e) {
                setError(String(e instanceof Error ? e.message : e));
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Working…" : "Confirm"}
          </button>
        </div>
      </dialog>
    </>
  );
}
export function ProductImage({
  image,
  alt,
  className = "",
}: {
  image: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  return failed ? (
    <div className={`image-fallback ${className}`} role="img" aria-label={alt}>
      <Icon name="box" />
      <span>Image unavailable</span>
    </div>
  ) : (
    <img
      className={className}
      src={
        image.startsWith("blob:") || image.startsWith("data:image/")
          ? image
          : `/assets/${image}.jpg`
      }
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}
export function useScenario() {
  const [params] = useSearchParams();
  return params.get("state") || "ready";
}
export function StateBoundary({
  children,
  emptyTitle,
  status = "ready",
  errorMessage,
  onRetry,
}: {
  children: ReactNode;
  emptyTitle?: string;
  status?: "loading" | "error" | "ready";
  errorMessage?: string;
  onRetry?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const scenario = params.get("state");
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (scenario === "loading" || (!scenario && status === "loading"))
    return (
      <div
        className="skeleton-layout"
        aria-busy="true"
        aria-label="Loading content"
      >
        <span>Loading your good things…</span>
        {[1, 2, 3].map((n) => (
          <div className="skeleton" key={n} />
        ))}
      </div>
    );
  if (
    ["error", "offline", "forbidden"].includes(scenario || "") ||
    !online ||
    (!scenario && status === "error")
  )
    return (
      <div className="state-page">
        <Icon name="alert" />
        <h2>
          {scenario === "forbidden"
            ? "This area needs permission."
            : scenario === "offline" || !online
              ? "You’re offline."
              : "We couldn’t load this."}
        </h2>
        <p>
          {scenario === "forbidden"
            ? "Sign in with the right account to continue."
            : errorMessage ||
              "Your selections are safe. Check your connection and try again."}
        </p>
        <button
          className="button red"
          onClick={() => {
            if (scenario) {
              params.delete("state");
              setParams(params);
            }
            onRetry?.();
          }}
        >
          Try again
          <Icon />
        </button>
        <Link to="/auth/login" className="text-link">
          Go to sign in
        </Link>
      </div>
    );
  if (scenario === "empty")
    return (
      <Empty
        title={emptyTitle}
        description="There are no items to show in this view yet."
      />
    );
  return <>{children}</>;
}
