import { useState } from "react";
import { Link } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import { ActionForm, Field, Icon, Status } from "../../components/ui";
import { AsyncAction, SectionTitle, value } from "./shared";

export function Profile() {
  const { state, run, notify } = useCommerce();
  const [replacement, setReplacement] = useState("");
  if (isApiMode) {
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
  return (
    <>
      <SectionTitle
        title="Your details"
        description="A few familiar details make Common feel like home."
      />
      <ActionForm
        className="account-form"
        submitLabel="Save your details"
        success="Your details have been saved for this session."
        onSubmit={async (data) => {
          const email = value(data, "email");
          await run({
            type: "saveProfile",
            name: value(data, "name"),
            email: state.user.email,
          });
          setReplacement(email !== state.user.email ? email : "");
        }}
      >
        <Field label="Full name" name="name" defaultValue={state.user.name} />
        <Field
          label="Email address"
          name="email"
          type="email"
          defaultValue={state.user.email}
          hint="A replacement email needs verification before it becomes your account email."
        />
      </ActionForm>
      {replacement && (
        <section className="account-section">
          <h3>Confirm your new email</h3>
          <p>
            A verification message would be sent to{" "}
            <strong>{replacement}</strong>. Your current email stays in place
            until you confirm. No email is sent in this preview.
          </p>
          <div className="button-row">
            <AsyncAction
              className="button red"
              onClick={async () => {
                await run({
                  type: "saveProfile",
                  name: state.user.name,
                  email: replacement,
                });
                await run({ type: "verifyEmail" });
                setReplacement("");
                notify(
                  "Your replacement demo email has been verified and saved.",
                );
              }}
            >
              Simulate email verification
              <Icon name="mail" />
            </AsyncAction>
            <button
              className="button outline"
              type="button"
              onClick={() => setReplacement("")}
            >
              Cancel email change
            </button>
          </div>
        </section>
      )}
      <section className="account-section account-detail-notes">
        <h3>Email verification</h3>
        <Status value={state.user.verified ? "verified" : "unverified"} />
        <p>
          {state.user.verified
            ? "Your demo email address has been confirmed."
            : "Confirm your email to complete your account setup."}
        </p>
        {!state.user.verified && (
          <Link className="text-link" to="/auth/verify">
            Verify email address
            <Icon />
          </Link>
        )}
        <p className="account-muted">
          Your changes won’t alter contact or delivery details saved with
          previous orders.
        </p>
      </section>
    </>
  );
}
