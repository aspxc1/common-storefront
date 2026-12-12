import { useNavigate } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { Icon } from "../../components/ui";
import { AsyncAction, SectionTitle } from "./shared";

export function Security() {
  const { run, notify } = useCommerce();
  const navigate = useNavigate();
  return (
    <>
      <SectionTitle
        title="Sign-in & security"
        description="Manage your active session for this browser."
      />
      <section className="account-section">
        <h3>Session</h3>
        <p>
          Signing out ends your active session on this browser and clears your
          bag.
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
