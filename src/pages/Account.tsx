import {
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useCommerce } from "../lib/commerce";
import { isApiMode } from "../lib/features";
import { Empty, Icon, PageHeading, StateBoundary } from "../components/ui";
import { AsyncAction } from "./account/shared";
import { Overview } from "./account/Overview";
import { OrderDetails, OrderList } from "./account/Orders";
import { Profile } from "./account/Profile";
import { Security } from "./account/Security";
import "./account.css";

export { AuthPage } from "./account/Auth";

const accountLinks: [string, string][] = [
  ["/account", "Overview"],
  ["/account/orders", "Orders"],
  ["/account/profile", "Your details"],
  ["/account/security", "Sign-in & security"],
  ["/saved", "Saved things"],
];

export function AccountPages() {
  const { state, run, notify } = useCommerce();
  const navigate = useNavigate();
  const location = useLocation();
  if (state.role === "guest")
    return (
      <div className="wrap account-page">
        <Empty
          title="A little space of your own."
          description="Sign in to see your orders and keep your good finds together."
          to={`/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`}
          action="Sign in to your account"
          icon="user"
        />
      </div>
    );
  return (
    <div className="wrap account-page">
      <PageHeading
        title="Your account"
        description="The good things, all in one place."
      />
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-identity">
            <Icon name="user" />
            <div>
              <strong>{state.user.name}</strong>
              <span>{state.user.username ? `@${state.user.username}` : ""}</span>
            </div>
          </div>
          <nav aria-label="Account">
            {accountLinks.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/account"}>
                {label}
                <Icon />
              </NavLink>
            ))}
          </nav>
          <AsyncAction
            className="account-signout"
            onClick={async () => {
              await run({ type: "signOut" });
              notify("You’ve signed out.");
              navigate("/home");
            }}
          >
            Sign out
            <Icon name="arrow" />
          </AsyncAction>
          <p className="account-private-note">
            {isApiMode ? (
              <>
                Sandbox account.
                <br />
                No real orders or payments are processed.
              </>
            ) : (
              <>
                Synthetic demo account.
                <br />
                Details stay in this session.
              </>
            )}
          </p>
        </aside>
        <div className="account-main">
          <StateBoundary>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="orders" element={<OrderList />} />
              <Route path="orders/:id" element={<OrderDetails />} />
              <Route path="profile" element={<Profile />} />
              <Route path="security" element={<Security />} />
              <Route
                path="*"
                element={
                  <Empty
                    title="This account page isn’t here."
                    description="Return to your account overview to find what you need."
                    to="/account"
                    action="Account overview"
                  />
                }
              />
            </Routes>
          </StateBoundary>
        </div>
      </div>
    </div>
  );
}
