import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode, isLive } from "../../lib/features";
import {
  ActionForm,
  Empty,
  Field,
  Icon,
  Notice,
  StateBoundary,
  useScenario,
} from "../../components/ui";
import {
  AsyncAction,
  PasswordFields,
  checkPasswords,
  pause,
  value,
} from "./shared";

const safeNext = (next: string | null) =>
  next &&
  /^\/(?!\/)/.test(next) &&
  !/[\\\u0000-\u001f]/.test(next) &&
  (!next.startsWith("/auth") || next.split("?")[0] === "/auth/verify")
    ? next
    : "/account";

const demoEmail = "avery@example.test";

export function AuthPage() {
  const { mode = "login" } = useParams();
  const [params] = useSearchParams();
  return (
    <StateBoundary>
      <AuthScreen key={mode} mode={mode} next={safeNext(params.get("next"))} />
    </StateBoundary>
  );
}

function AuthScreen({ mode, next }: { mode: string; next: string }) {
  const { state, run, notify, login, register } = useCommerce();
  const navigate = useNavigate();
  const scenario = useScenario();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState(false);
  const [params] = useSearchParams();
  const suffix = `?next=${encodeURIComponent(next)}`;
  const expired = scenario === "expired" || params.get("token") === "expired";
  const invalid = scenario === "invalid" || params.get("token") === "invalid";
  const used = scenario === "used" || params.get("token") === "used";
  const titles: Record<string, string> = {
    login: "Good to see you.",
    register: "Make yourself at home.",
    recover: "Let’s get you back in.",
    reset: "A fresh start.",
    verify: "One last thing.",
  };
  if (!titles[mode] || (isApiMode && ["recover", "reset", "verify"].includes(mode)))
    return (
      <div className="wrap account-page">
        <Empty
          title="This page isn’t here."
          description="Return to sign in to continue."
          to="/auth/login"
          action="Go to sign in"
          icon="user"
        />
      </div>
    );
  const signIn = async (name?: string, address?: string) => {
    await run({ type: "signIn", role: "customer", name, email: address });
    navigate(next, { replace: true });
    notify("You’re signed in to the demo account.");
  };
  return (
    <div className="wrap auth-page">
      <div className="auth-intro">
        <Link className="text-link" to="/shop">
          Back to the store
        </Link>
        <h1>{titles[mode]}</h1>
        <p>
          {mode === "register"
            ? "Keep your good finds, delivery details and orders together."
            : mode === "login"
              ? "Your orders, your favorites, your little corner of Common."
              : mode === "verify"
                ? "Confirm your email to finish setting up your account."
                : "A few simple steps, then back to the good things."}
        </p>
        {!isApiMode && (
          <div className="auth-demo-note">
            <Icon name="lock" />
            <p>
              This is a frontend preview. Use synthetic details only. Sign-in,
              emails and password changes are simulated; passwords are never
              saved.
            </p>
          </div>
        )}
        {isLive("guestCheckout") && (
          <Link className="text-link" to="/guest-order">
            Looking for a guest order?
            <Icon />
          </Link>
        )}
      </div>
      <div className="auth-content">
        {scenario === "session-expired" && (
          <Notice tone="warning">
            {isApiMode
              ? "Your session ended. Sign in to return to where you left off."
              : "Your demo session ended. Sign in to return to where you left off."}
          </Notice>
        )}
        {mode === "login" && (
          <>
            <h2>Sign in</h2>
            <ActionForm
              submitLabel="Sign in"
              onSubmit={async (data) => {
                if (isApiMode) {
                  const user = await login({
                    username: value(data, "username"),
                    password: value(data, "password"),
                  });
                  const destination =
                    user.role === "admin" && next === "/account"
                      ? "/admin"
                      : next;
                  navigate(destination, { replace: true });
                  notify(`Welcome back, ${user.name}.`);
                  return;
                }
                if (value(data, "password").length < 8)
                  throw new Error(
                    "Enter a demo password of at least 8 characters, or use the demo account below.",
                  );
                await signIn(undefined, value(data, "email"));
              }}
            >
              {isApiMode ? (
                <Field label="Username" name="username">
                  <input type="text" autoComplete="username" maxLength={255} />
                </Field>
              ) : (
                <Field label="Email address" name="email" type="email" />
              )}
              <Field
                label={isApiMode ? "Password" : "Demo password"}
                name="password"
                type="password"
                pattern={isApiMode ? undefined : ".{8,}"}
              />
              {!isApiMode && (
                <Link
                  className="text-link auth-recover"
                  to={`/auth/recover${suffix}`}
                >
                  Forgot your password?
                </Link>
              )}
            </ActionForm>
            {!isApiMode && (
              <>
                <div className="auth-divider">
                  <span>Or take a look around</span>
                </div>
                <AsyncAction
                  className="button outline auth-demo-button"
                  onClick={() => signIn("Avery Morgan", demoEmail)}
                >
                  Use demo customer account
                  <Icon name="arrow" />
                </AsyncAction>
              </>
            )}
            <p className="auth-switch">
              New to Common?{" "}
              <Link className="text-link" to={`/auth/register${suffix}`}>
                Create an account
              </Link>
            </p>
          </>
        )}
        {mode === "register" && (
          <>
            <h2>Create an account</h2>
            <ActionForm
              submitLabel={isApiMode ? "Create account" : "Create demo account"}
              onSubmit={async (data) => {
                checkPasswords(data);
                if (isApiMode) {
                  const user = await register({
                    name: value(data, "name"),
                    username: value(data, "username"),
                    password: value(data, "password"),
                  });
                  navigate(next, { replace: true });
                  notify(`Welcome to Common, ${user.name}.`);
                  return;
                }
                if (!data.get("agreement"))
                  throw new Error(
                    "Please acknowledge the preview before continuing.",
                  );
                await signIn(value(data, "name"), value(data, "email"));
              }}
            >
              <Field label="Full name" name="name" />
              {isApiMode ? (
                <Field
                  label="Username"
                  name="username"
                  hint="3–32 characters: letters, numbers, dots, underscores, or hyphens."
                >
                  <input type="text" autoComplete="username" maxLength={32} />
                </Field>
              ) : (
                <Field label="Email address" name="email" type="email" />
              )}
              <PasswordFields />
              {!isApiMode && (
                <label className="account-check">
                  <input type="checkbox" name="agreement" required />
                  <span>I’m using made-up details in this frontend preview.</span>
                </label>
              )}
            </ActionForm>
            <p className="auth-switch">
              Already at home here?{" "}
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Sign in
              </Link>
            </p>
          </>
        )}
        {mode === "recover" &&
          (done ? (
            <>
              <div className="account-success-symbol">
                <Icon name="mail" />
              </div>
              <h2>Check your inbox.</h2>
              <p>
                If an account exists for {email}, a recovery link would be sent.
                No email leaves this preview.
              </p>
              <Notice title="Preview recovery link">
                The link below simulates a valid, one-use recovery email.
              </Notice>
              <Link
                className="button red"
                to={`/auth/reset?token=demo-reset&next=${encodeURIComponent(next)}`}
              >
                Open demo recovery link
                <Icon />
              </Link>
              <AsyncAction
                onClick={async () => {
                  await pause();
                  setResent(true);
                }}
              >
                {resent ? "Demo link resent" : "Resend recovery link"}
              </AsyncAction>
              {resent && (
                <Notice tone="success">
                  A new recovery message was simulated.
                </Notice>
              )}
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Back to sign in
              </Link>
            </>
          ) : (
            <>
              <h2>Reset your password</h2>
              <p>Enter your email and we’ll show the next step.</p>
              <ActionForm
                submitLabel="Send recovery link"
                onSubmit={async (data) => {
                  await pause();
                  setEmail(value(data, "email"));
                  setDone(true);
                }}
              >
                <Field label="Email address" name="email" type="email" />
              </ActionForm>
              <Link className="text-link" to={`/auth/login${suffix}`}>
                Back to sign in
              </Link>
            </>
          ))}
        {mode === "reset" &&
          (expired || invalid || used ? (
            <>
              <h2>
                {used
                  ? "This link was already used."
                  : expired
                    ? "This link has expired."
                    : "This link isn’t valid."}
              </h2>
              <Notice tone="warning">
                Request a new recovery link to choose a password.
              </Notice>
              <Link className="button red" to={`/auth/recover${suffix}`}>
                Get a new link
                <Icon />
              </Link>
            </>
          ) : done ? (
            <>
              <div className="account-success-symbol">
                <Icon name="check" />
              </div>
              <h2>Your reset is complete.</h2>
              <p>
                The password change and session sign-out were simulated. No
                password was stored. This demo link is now used.
              </p>
              <Link className="button red" to={`/auth/login${suffix}`}>
                Return to sign in
                <Icon />
              </Link>
            </>
          ) : (
            <>
              <h2>Choose a new password</h2>
              <p>
                This demo recovery link can be used once while this screen is
                open.
              </p>
              <ActionForm
                submitLabel="Reset demo password"
                onSubmit={async (data) => {
                  checkPasswords(data);
                  await pause();
                  await run({ type: "signOut" });
                  setDone(true);
                }}
              >
                <PasswordFields />
              </ActionForm>
            </>
          ))}
        {mode === "verify" &&
          (expired || invalid || used ? (
            <>
              <h2>
                {used
                  ? "This link was already used."
                  : expired
                    ? "A new link is needed."
                    : "This link isn’t valid."}
              </h2>
              <Notice tone="warning">
                The verification link{" "}
                {used
                  ? "has already been used"
                  : expired
                    ? "has expired"
                    : "couldn’t be recognized"}
                . Request a fresh one below.
              </Notice>
              <Link className="button red" to={`/auth/verify${suffix}`}>
                Get a fresh demo link
                <Icon />
              </Link>
            </>
          ) : done || state.user.verified ? (
            <>
              <div className="account-success-symbol">
                <Icon name="check" />
              </div>
              <h2>Email confirmed.</h2>
              <p>Your demo email is verified. You’re all set to continue.</p>
              <Link className="button red" to={next}>
                Continue
                <Icon />
              </Link>
            </>
          ) : (
            <>
              <h2>Verify your email</h2>
              <p>
                A verification link would be sent to{" "}
                <strong>{state.user.email || "your email address"}</strong>. No
                message is sent in this preview.
              </p>
              {state.role === "guest" ? (
                <Notice>
                  Please{" "}
                  <Link
                    className="text-link"
                    to="/auth/login?next=%2Fauth%2Fverify"
                  >
                    sign in
                  </Link>{" "}
                  to verify your demo email.
                </Notice>
              ) : (
                <AsyncAction
                  className="button red"
                  onClick={async () => {
                    await run({ type: "verifyEmail" });
                    setDone(true);
                  }}
                >
                  Open demo verification link
                  <Icon name="check" />
                </AsyncAction>
              )}
              <AsyncAction
                onClick={async () => {
                  await pause();
                  setResent(true);
                }}
              >
                {resent ? "Demo link resent" : "Resend verification email"}
              </AsyncAction>
              {resent && (
                <Notice tone="success">
                  A fresh verification email was simulated. No message was sent.
                </Notice>
              )}
            </>
          ))}
      </div>
    </div>
  );
}
