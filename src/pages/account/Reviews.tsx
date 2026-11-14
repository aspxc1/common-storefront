import { useState } from "react";
import { useParams } from "react-router-dom";
import { useCommerce } from "../../lib/commerce";
import {
  ActionForm,
  ConfirmButton,
  Empty,
  Field,
  Icon,
  Notice,
  ProductImage,
  Status,
  useScenario,
} from "../../components/ui";
import { SectionTitle, value } from "./shared";

export function ReviewPage() {
  const { productId } = useParams();
  const { state, run, notify } = useCommerce();
  const scenario = useScenario();
  const product =
    scenario === "missing"
      ? undefined
      : state.products.find((product) => product.id === productId);
  const review = state.reviews.find((review) => review.productId === productId);
  const eligible = state.orders.some(
    (order) =>
      order.status === "delivered" &&
      order.items.some((item) => item.productId === productId),
  );
  const [rating, setRating] = useState(review?.rating || 0);
  if (!product)
    return (
      <Empty
        title="We couldn’t find that product."
        description="Return to your orders to choose a product to review."
        to="/account/orders"
        action="View your orders"
      />
    );
  if (!eligible)
    return (
      <Empty
        title="A review comes after delivery."
        description="You can review products from your delivered purchases. Find a delivered order to get started."
        to="/account/orders"
        action="View your orders"
        icon="star"
      />
    );
  return (
    <>
      <SectionTitle
        title={review ? "Your review" : "Share a little feedback."}
        description="A thoughtful review helps the next person find their good thing."
      />
      <div className="account-review-product">
        <ProductImage image={product.image} alt={product.alt} />
        <div>
          <span>{product.brand}</span>
          <h3>{product.name}</h3>
          <p>Verified demo purchase</p>
        </div>
      </div>
      {review && (
        <Notice title="Your review status">
          <Status value={review.status} />
          <p>
            {review.status === "pending"
              ? "The store team will review your submission before it is published."
              : review.status === "hidden"
                ? "This review is not visible to shoppers. Editing it will resubmit it for moderation."
                : "Your review is visible on this product in the demo."}
          </p>
        </Notice>
      )}
      <ActionForm
        className="account-form"
        submitLabel={review ? "Update review" : "Submit review"}
        success="Your review has been submitted for moderation."
        onSubmit={async (data) => {
          if (!rating) throw new Error("Choose a rating from 1 to 5.");
          await run({
            type: "saveReview",
            review: {
              id: review?.id || crypto.randomUUID(),
              productId: product.id,
              rating,
              title: value(data, "reviewTitle"),
              body: value(data, "reviewBody"),
              status: "pending",
            },
          });
          notify("Thanks. Your review is awaiting moderation.");
        }}
      >
        <fieldset className="account-rating">
          <legend>Your rating</legend>
          <div>
            {[1, 2, 3, 4, 5].map((number) => (
              <button
                key={number}
                type="button"
                aria-pressed={rating === number}
                aria-label={`${number} ${number === 1 ? "star" : "stars"}`}
                className={number <= rating ? "selected" : ""}
                onClick={() => setRating(number)}
              >
                <Icon name="star" />
                <span>{number}</span>
              </button>
            ))}
          </div>
          <span>{rating ? `${rating} of 5 stars` : "Choose a rating"}</span>
        </fieldset>
        <Field
          label="Review title"
          name="reviewTitle"
          defaultValue={review?.title}
        />
        <Field label="Your review" name="reviewBody">
          <textarea
            id="field-reviewBody"
            name="reviewBody"
            rows={6}
            maxLength={2000}
            defaultValue={review?.body}
            required
          />
        </Field>
        <p className="account-muted">
          Share your experience with the product. Please keep personal details
          out of your review.
        </p>
      </ActionForm>
      {review && (
        <div className="account-section">
          <ConfirmButton
            title="Withdraw your review?"
            description="Your review will no longer be visible to shoppers. You can write a fresh review later."
            onConfirm={async () => {
              await run({ type: "removeReview", id: review.id });
              notify("Your review has been removed.");
            }}
          >
            Withdraw review
          </ConfirmButton>
        </div>
      )}
    </>
  );
}
