import { Link } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import { Empty, Icon } from "../../components/ui";
import { SectionTitle } from "./shared";
import { OrderRow } from "./Orders";

export function Overview() {
  const { state } = useCommerce();
  const recent = state.orders.slice(0, 2);
  return (
    <>
      <SectionTitle
        title={`Hello, ${state.user.name.split(" ")[0]}.`}
        description="Make yourself comfortable. Here’s where things stand."
      />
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
            {state.user.username ? (
              <>
                <br />@{state.user.username}
              </>
            ) : (
              ""
            )}
          </p>
          <Link className="text-link" to="/account/profile">
            View your details
            <Icon name="arrow" />
          </Link>
        </section>
        <section>
          <h3>Sign-in & security</h3>
          <p>Manage your active session for this browser.</p>
          <Link className="text-link" to="/account/security">
            Manage session
            <Icon name="arrow" />
          </Link>
        </section>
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
