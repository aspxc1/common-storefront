import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode } from "../../lib/features";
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
  value,
} from "./shared";

const safeNext = (next: string | null) =>
  next &&
  /^\/(?!\/)/.test(next) &&
  !/[\\\u0000-\u001f]/.test(next) &&
  !next.startsWith("/auth")
    ? next
    : "/account";

const demoUsername = "avery.morgan";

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
  const { run, notify, login, register } = useCommerce();
  const navigate = useNavigate();
  const scenario = useScenario();
  const suffix = `?next=${encodeURIComponent(next)}`;
  const titles: Record<string, string> = {
    login: "Good to see you.",
    register: "Make yourself at home.",
  };
  if (!titles[mode])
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
  const signIn = async (name?: string, username?: string) => {
    await run({ type: "signIn", role: "customer", name, email: username });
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
            : "Your orders, your favorites, your little corner of Common."}
        </p>
        {!isApiMode && (
          <div className="auth-demo-note">
            <Icon name="lock" />
            <p>
              This is a frontend preview. Use synthetic details only. Demo
              sign-in is simulated for this session; passwords are never saved.
            </p>
          </div>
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
                await signIn(undefined, value(data, "username"));
              }}
            >
              <Field label="Username" name="username">
                <input type="text" autoComplete="username" maxLength={255} />
              </Field>
              <Field
                label={isApiMode ? "Password" : "Demo password"}
                name="password"
                type="password"
                pattern={isApiMode ? undefined : ".{8,}"}
              />
            </ActionForm>
            {!isApiMode && (
              <>
                <div className="auth-divider">
                  <span>Or take a look around</span>
                </div>
                <AsyncAction
                  className="button outline auth-demo-button"
                  onClick={() => signIn("Avery Morgan", demoUsername)}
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
                await signIn(value(data, "name"), value(data, "username"));
              }}
            >
              <Field label="Full name" name="name" />
              <Field
                label="Username"
                name="username"
                hint="3–32 characters: letters, numbers, dots, underscores, or hyphens."
              >
                <input type="text" autoComplete="username" maxLength={32} />
              </Field>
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
      </div>
    </div>
  );
}
