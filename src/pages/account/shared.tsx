import { useState, type ReactNode } from "react";
import { Field, Notice } from "../../components/ui";
import { isApiMode } from "../../lib/features";
import type { Address, Order } from "../../types";

export const value = (data: FormData, key: string) =>
  String(data.get(key) || "").trim();

export const pause = () =>
  new Promise<void>((resolve) => window.setTimeout(resolve, 300));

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

export function PasswordFields({ current = false }: { current?: boolean }) {
  return (
    <>
      {current && (
        <Field
          label={isApiMode ? "Current password" : "Current demo password"}
          name="currentPassword"
          type="password"
          hint={
            isApiMode
              ? undefined
              : "Use any test password. This preview does not authenticate credentials."
          }
        />
      )}
      <Field
        label={
          isApiMode
            ? current
              ? "New password"
              : "Password"
            : "New demo password"
        }
        name="password"
        type="password"
        pattern=".{8,}"
        hint={
          isApiMode
            ? "At least 8 characters."
            : "At least 8 characters. Use a made-up password for this preview."
        }
      />
      <Field
        label={
          isApiMode
            ? current
              ? "Confirm new password"
              : "Confirm password"
            : "Confirm new password"
        }
        name="confirmation"
        type="password"
      />
    </>
  );
}

export function checkPasswords(data: FormData) {
  if (value(data, "password").length < 8)
    throw new Error(
      isApiMode
        ? "Password must be at least 8 characters."
        : "Use at least 8 characters for your demo password.",
    );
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

export function cancellationStatus(order: Order) {
  const event = order.timeline
    .filter((item) => item.title.startsWith("Cancellation"))
    .at(-1);
  if (!event) return "";
  if (order.payment === "refunded") return "refunded";
  return event.title.includes("declined")
    ? "declined"
    : event.title.includes("approved")
      ? "approved"
      : "requested";
}
