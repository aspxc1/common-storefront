import type { Product } from "../../types";
import { type ReactNode, useState, useRef } from "react";
import {
  Notice,
  Icon,
  PageHeading,
  useScenario,
  StateBoundary,
} from "../../components/ui";
import { useSearchParams } from "react-router-dom";

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

export const stock = (p: Product) =>
  p.variants.reduce((sum, v) => sum + v.stock, 0);

export const cents = (value: string) => {
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Enter a valid USD amount with up to two decimal places.");
  const n = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new Error("Enter an amount greater than zero.");
  return n;
};

export const text = (data: FormData, key: string) =>
  String(data.get(key) || "").trim();

export function AsyncButton({
  children,
  onClick,
  disabled = false,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => Promise<void>;
  disabled?: boolean;
  primary?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  return (
    <div className="admin-async">
      <button
        type="button"
        className={`button ${primary ? "red" : "outline"}`}
        disabled={disabled || busy}
        aria-busy={busy}
        onClick={async () => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError("");
          try {
            await onClick();
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "The change could not be saved. Try again.",
            );
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : children}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function AdminEmpty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-empty">
      <Icon name="box" />
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}

export function FilterBar({
  query,
  onQuery,
  placeholder,
  children,
}: {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-toolbar">
      <label className="admin-search">
        <span className="sr-only">{placeholder}</span>
        <Icon name="search" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
        />
      </label>
      {children}
    </div>
  );
}

export function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="admin-filter">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option value={v} key={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function useFilters() {
  const [params, setParams] = useSearchParams();
  return {
    query: params.get("q") || "",
    filter: params.get("filter") || "all",
    set: (key: string, value: string) => {
      const next = new URLSearchParams(params);
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
      next.delete("page");
      setParams(next, { replace: true });
    },
  };
}

export function usePage<T>(rows: T[], size = 12) {
  const [params, setParams] = useSearchParams();
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));
  return {
    rows: rows.slice((page - 1) * size, page * size),
    footer: (
      <div className="admin-pagination">
        <span>
          {rows.length
            ? `${(page - 1) * size + 1}–${Math.min(page * size, rows.length)} of ${rows.length}`
            : "0 records"}
        </span>
        {pages > 1 && (
          <div className="button-row">
            <button
              className="button outline"
              disabled={page === 1}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("page", String(page - 1));
                setParams(next);
              }}
            >
              Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button
              className="button outline"
              disabled={page === pages}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("page", String(page + 1));
                setParams(next);
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    ),
  };
}

export function Table({
  headers,
  children,
  label,
}: {
  headers: string[];
  children: ReactNode;
  label: string;
}) {
  return (
    <div
      className="admin-table-wrap"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="admin-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <PageHeading title={title} description={description}>
      {children}
    </PageHeading>
  );
}

export function ScreenBoundary({ children }: { children: ReactNode }) {
  const scenario = useScenario();
  return scenario === "empty" ? (
    <>{children}</>
  ) : (
    <StateBoundary>{children}</StateBoundary>
  );
}
