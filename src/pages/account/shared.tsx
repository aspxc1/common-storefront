import { useState, type ReactNode } from "react";
import { Field, Notice } from "../../components/ui";
import type { Address } from "../../types";

export const value = (data: FormData, key: string) =>
  String(data.get(key) || "").trim();

export function AsyncAction({
  children,
  onClick,
  className = "button outline",
  pendingLabel = "Working…",
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => Promise<void>;
  className?: string;
  pendingLabel?: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="account-action">
      <button
        className={className}
        type="button"
        disabled={disabled || pending}
        onClick={async () => {
          setPending(true);
          setError("");
          try {
            await onClick();
          } catch (error) {
            setError(
              error instanceof Error ? error.message : "Please try again.",
            );
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? pendingLabel : children}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function PasswordFields() {
  return (
    <>
      <Field
        label="Password"
        name="password"
        type="password"
        pattern=".{8,}"
        hint="At least 8 characters."
      />
      <Field label="Confirm password" name="confirmation" type="password" />
    </>
  );
}

export function checkPasswords(data: FormData) {
  if (value(data, "password").length < 8)
    throw new Error("Password must be at least 8 characters.");
  if (value(data, "password") !== value(data, "confirmation"))
    throw new Error("Your passwords do not match. Please enter them again.");
}

export function SectionTitle({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="account-section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function AddressText({ address }: { address: Address }) {
  return (
    <address>
      {address.name}
      <br />
      {address.line1}
      <br />
      {address.city}, {address.postalCode}
      <br />
      {address.country}
    </address>
  );
}
