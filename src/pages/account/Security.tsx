import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
import { ActionForm, ConfirmButton, Icon, Notice } from "../../components/ui";
import {
  AsyncAction,
  PasswordFields,
  SectionTitle,
  checkPasswords,
  pause,
  value,
} from "./shared";

export function Security() {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const [changed, setChanged] = useState(0);
  const [closure, setClosure] = useState(false);
  const [proof, setProof] = useState("");
  if (isApiMode) {
    return (
      <>
        <SectionTitle
          title="Sign-in & security"
          description="Manage your active session for this browser."
        />
        <section className="account-section">
          <h3>Session</h3>
          <p>
            You’re signed in with a persistent session cookie. Signing out ends
            your session on this browser and clears your bag.
          </p>
          <AsyncAction
            onClick={async () => {
              await run({ type: "signOut" });
              navigate("/auth/login");
              notify("You’ve signed out.");
            }}
          >
            Sign out
            <Icon name="lock" />
          </AsyncAction>
        </section>
      </>
    );
  }
  return (
    <>
      <SectionTitle
        title="Sign-in & security"
        description="A little care for your corner of Common."
      />
      <section>
        <h3>Change your password</h3>
        <p className="account-section-copy">
          Use a made-up password here. This preview validates the form and
          simulates a change; it never saves or authenticates passwords.
        </p>
        {changed > 0 && (
          <Notice tone="success">
            Your demo password change is complete. No password was saved.
          </Notice>
        )}
        <ActionForm
          key={changed}
          className="account-form"
          submitLabel="Change demo password"
          success="Password change simulated. No password was saved."
          onSubmit={async (data) => {
            checkPasswords(data);
            if (!value(data, "currentPassword"))
              throw new Error("Enter a demo current password.");
            await pause();
            setChanged((count) => count + 1);
            notify("Demo password change complete.");
          }}
        >
          <PasswordFields current />
        </ActionForm>
      </section>
      <section className="account-section">
        <h3>Session</h3>
        <p>
          You’re signed in to a synthetic account in this browser session.
          Refreshing starts a new signed-out session.
        </p>
        <AsyncAction
          onClick={async () => {
            await run({ type: "signOut" });
            navigate("/auth/login");
            notify("Demo session ended.");
          }}
        >
          Sign out of this session
          <Icon name="lock" />
        </AsyncAction>
      </section>
      <section className="account-section account-close">
        <h3>Close your account</h3>
        <p>
          Closing this demo account signs you out and clears your optional
          profile, saved addresses, favorites and bag. Synthetic order and
          refund records remain for the store’s order history.
        </p>
        <button
          className="text-link account-danger-link"
          type="button"
          onClick={() => setClosure(!closure)}
          aria-expanded={closure}
        >
          {closure ? "Keep my account" : "Close my demo account"}
          <Icon name={closure ? "close" : "arrow"} />
        </button>
        {closure && (
          <div className="account-closure-confirm">
            <Notice tone="warning" title="This clears your demo account">
              This action cannot be undone in this session. Type your current{" "}
              {isApiMode ? "username" : "email"} to confirm access before
              closing.
            </Notice>
            <label className="field">
              <span>
                {isApiMode ? "Confirm username" : "Confirm account email"}
              </span>
              <input
                type={isApiMode ? "text" : "email"}
                value={proof}
                onChange={(e) => setProof(e.target.value)}
                autoComplete="off"
              />
            </label>
            {proof.trim().toLowerCase() ===
            (isApiMode ? state.user.username ?? "" : state.user.email).toLowerCase() ? (
              <ConfirmButton
                title="Close your demo account?"
                description="Your profile, saved addresses, favorites and bag will be cleared, and you will be signed out. Synthetic order/refund records are retained."
                danger
                onConfirm={async () => {
                  await run({ type: "closeAccount" });
                  navigate("/home");
                  notify("Your demo account has been closed.");
                }}
              >
                Permanently close demo account
              </ConfirmButton>
            ) : (
              <button className="button outline" disabled>
                {isApiMode
                  ? "Confirm your username to continue"
                  : "Confirm your email to continue"}
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
