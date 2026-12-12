import { useCommerce } from "../../lib/commerce";
import { SectionTitle } from "./shared";

export function Profile() {
  const { state } = useCommerce();
  return (
    <>
      <SectionTitle
        title="Your details"
        description="A few familiar details make Common feel like home."
      />
      <section className="account-section account-detail-notes">
        <h3>Account identity</h3>
        <p>
          <strong>{state.user.name}</strong>
          {state.user.username ? (
            <>
              <br />@{state.user.username}
            </>
          ) : null}
        </p>
        <p className="account-muted">
          Contact emails and delivery details are collected per order at
          checkout.
        </p>
      </section>
    </>
  );
}
