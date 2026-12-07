import { Link } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { isApiMode, isLive } from "../../lib/features";
import { Empty, Icon, Notice } from "../../components/ui";
import { AddressText, SectionTitle } from "./shared";
import { OrderRow } from "./Orders";

export function Overview() {
  const { state } = useCommerce();
  const recent = state.orders.slice(0, 2);
  const address = state.addresses.find((a) => a.isDefault);
  return (
    <>
      <SectionTitle
        title={`Hello, ${state.user.name.split(" ")[0]}.`}
        description="Make yourself comfortable. Here’s where things stand."
      />
      {!isApiMode && !state.user.verified && (
        <Notice title="Confirm your email">
          <p>Finish setting up your demo account.</p>
          <Link className="text-link" to="/auth/verify">
            Verify email
            <Icon />
          </Link>
        </Notice>
      )}
      <section className="account-section">
        <SectionTitle title="Recent orders">
          <Link className="text-link" to="/account/orders">
            View all
            <Icon />
          </Link>
        </SectionTitle>
        {recent.length ? (
          recent.map((order) => <OrderRow key={order.id} order={order} />)
        ) : (
          <Empty
            title="Your first good find is out there."
            description="Once you place an order, you can follow it here."
          />
        )}
      </section>
      <div className="account-overview-details">
        <section>
          <h3>Your details</h3>
          <p>
            {state.user.name}
            <br />
            {isApiMode
              ? state.user.username
                ? `@${state.user.username}`
                : ""
              : state.user.email}
          </p>
          <Link className="text-link" to="/account/profile">
            {isApiMode ? "View your details" : "Edit your details"}
            <Icon name={isApiMode ? "arrow" : "edit"} />
          </Link>
        </section>
        {isLive("addresses") ? (
          <section>
            <h3>Default delivery address</h3>
            {address ? (
              <AddressText address={address} />
            ) : (
              <p>You haven’t saved a delivery address yet.</p>
            )}
            <Link className="text-link" to="/account/addresses">
              Manage addresses
              <Icon name="arrow" />
            </Link>
          </section>
        ) : (
          <section>
            <h3>Sign-in & security</h3>
            <p>Signed in with a persistent session cookie.</p>
            <Link className="text-link" to="/account/security">
              Manage session
              <Icon name="arrow" />
            </Link>
          </section>
        )}
      </div>
      <div className="account-saved-line">
        <div>
          <h3>A place for your favorites.</h3>
          <p>
            {state.saved.length
              ? `${state.saved.length} saved ${state.saved.length === 1 ? "thing" : "things"} to come back to.`
              : "Keep the things you like close by."}
          </p>
        </div>
        <Link className="button outline" to="/saved">
          Your saved things
          <Icon name="heart" />
        </Link>
      </div>
    </>
  );
}
