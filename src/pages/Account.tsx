import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useCommerce } from "../lib/commerce";
import { isApiMode, isLive, type FeatureKey } from "../lib/features";
import { Empty, Icon, PageHeading, StateBoundary } from "../components/ui";
import { AsyncAction } from "./account/shared";
import { Overview } from "./account/Overview";
import { OrderDetails, OrderList } from "./account/Orders";
import { Profile } from "./account/Profile";
import { Addresses } from "./account/Addresses";
import { Security } from "./account/Security";
import { Returns } from "./account/Returns";
import { ReviewPage } from "./account/Reviews";
import "./account.css";

export { AuthPage } from "./account/Auth";
export { GuestOrderPage } from "./account/GuestOrder";

const accountLinks: [string, string, FeatureKey?][] = [
  ["/account", "Overview"],
  ["/account/orders", "Orders"],
  ["/account/profile", "Your details"],
  ["/account/addresses", "Addresses", "addresses"],
  ["/account/security", "Sign-in & security"],
  ["/account/returns", "Returns & cancellations", "returns"],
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
          description="Sign in to see your orders, manage delivery addresses and keep your good finds together."
          to={`/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`}
          action="Sign in to your account"
          icon="user"
        />
        {isLive("guestCheckout") && (
          <p className="account-guest-note">
            Placed an order without an account?{" "}
            <Link className="text-link" to="/guest-order">
              Find your guest order
            </Link>
          </p>
        )}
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
              <span>
                {isApiMode
                  ? state.user.username
                    ? `@${state.user.username}`
                    : ""
                  : state.user.email}
              </span>
            </div>
          </div>
          <nav aria-label="Account">
            {accountLinks
              .filter(([, , feature]) => !feature || isLive(feature))
              .map(([to, label]) => (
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
              <Route path="addresses" element={<Addresses />} />
              <Route path="security" element={<Security />} />
              <Route path="returns" element={<Returns />} />
              <Route path="review/:productId" element={<ReviewPage />} />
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
