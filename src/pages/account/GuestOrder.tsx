import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import {
  ActionForm,
  Field,
  Icon,
  Notice,
  PageHeading,
  StateBoundary,
  useScenario,
} from "../../components/ui";
import { OrderView } from "./Orders";
import { pause, value } from "./shared";

export function GuestOrderPage() {
  const { state } = useCommerce();
  const [authorized, setAuthorized] = useState("");
  const scenario = useScenario();
  const [params] = useSearchParams();
  const order = state.orders.find((order) => order.id === authorized);
  return (
    <div className="wrap account-page guest-order-page">
      <PageHeading
        title="Find your order"
        description="A good thing is on its way. Let’s see where it is."
      />
      <StateBoundary>
        {order ? (
          <>
            <div className="guest-proof-banner">
              <Notice title="Synthetic guest access">
                You opened this one demo order using illustrative access proof.
                Real order access requires a secure, order-scoped backend link.
              </Notice>
              <button
                className="text-link"
                type="button"
                onClick={() => setAuthorized("")}
              >
                Look up another order
                <Icon name="search" />
              </button>
            </div>
            <OrderView order={order} guest />
          </>
        ) : (
          <div className="guest-order-layout">
            <div>
              <h2>No account? No problem.</h2>
              <p>
                Use your order reference, checkout email and the access code
                from your order message to open a guest purchase.
              </p>
              <Notice title="Try the demo">
                Reference: <strong>CM-1032</strong>
                <br />
                Email: <strong>avery@example.test</strong>
                <br />
                Synthetic access code: <strong>DEMO-ACCESS</strong>
                <p>
                  These are public sample details. No real email or secure
                  access check takes place.
                </p>
              </Notice>
              <Link className="text-link" to="/auth/login">
                Have an account? Sign in
                <Icon />
              </Link>
            </div>
            <ActionForm
              submitLabel="Find guest order"
              onSubmit={async (data) => {
                await pause();
                if (scenario === "expired")
                  throw new Error(
                    "This demo access code has expired. Open Find your order again to use a fresh synthetic code.",
                  );
                const candidate = state.orders.find(
                  (order) =>
                    order.id.toUpperCase() ===
                      value(data, "orderReference").toUpperCase() &&
                    order.email.toLowerCase() ===
                      value(data, "orderEmail").toLowerCase(),
                );
                if (
                  scenario === "missing" ||
                  scenario === "invalid" ||
                  !candidate ||
                  value(data, "accessCode") !== "DEMO-ACCESS"
                )
                  throw new Error(
                    "Those details don’t match a demo guest order. Check all three fields and try again.",
                  );
                setAuthorized(candidate.id);
              }}
            >
              <Field
                label="Order reference"
                name="orderReference"
                defaultValue={params.get("order") || undefined}
                hint="For example, CM-1032."
              />
              <Field
                label="Checkout email address"
                name="orderEmail"
                type="email"
              />
              <Field
                label="Order access code"
                name="accessCode"
                hint="Use DEMO-ACCESS for this synthetic preview."
              />
            </ActionForm>
          </div>
        )}
      </StateBoundary>
    </div>
  );
}
