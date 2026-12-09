import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../components/GlassButton.jsx";
import { Heading } from "./shared.jsx";
import { money } from "./data.js";
import { newId } from "./store.js";
import { useCustomer } from "./CustomerContext.jsx";
import {
  createReview,
  deleteReview,
  reviewableItems,
  reviewLimits,
} from "./reviewService.js";

const labels = ["Poor", "Fair", "Good", "Very good", "Excellent"];

export function Stars({ value }) {
  return (
    <span aria-label={`${value} out of 5 stars`}>
      {"★".repeat(value)}
      <span className="cu-muted">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export function Reviews() {
  const { state, update, notify } = useCustomer();
  const [params, setParams] = useSearchParams();
  const items = reviewableItems(state);
  const waiting = items.filter((i) => !i.review);
  const mine = (state.reviews || []).filter(
    (r) => r.customerId === state.customerId,
  );
  const wanted = params.get("order") && params.get("product")
    ? `${params.get("order")}/${params.get("product")}`
    : "";
  const [openKey, setOpenKey] = useState(wanted);
  const chosen = waiting.find((i) => i.key === openKey);

  const submit = (input) => {
    update((s) => createReview(s, input).state, { requirePersistence: true });
    setOpenKey("");
    if (params.get("order")) setParams({}, { replace: true });
    notify("Thank you! Your review has been posted.");
  };

  const remove = (id) => {
    if (!window.confirm("Delete this review? This cannot be undone.")) return;
    try {
      update((s) => deleteReview(s, id));
      notify("Your review was deleted.");
    } catch (e) {
      notify(e.message);
    }
  };

  return (
    <>
      <Heading eyebrow="Tell others what you think">My Reviews.</Heading>

      <section className="cu-panel">
        <h2>Waiting for your review</h2>
        {items.length === 0 && (
          <p>
            You can review a product once its order has been delivered.{" "}
            <Link to="/customer/orders">Track your orders</Link>
          </p>
        )}
        {items.length > 0 && waiting.length === 0 && (
          <p>You have reviewed every delivered product. Thank you!</p>
        )}
        {waiting.map((i) => (
          <div className="cu-line" key={i.key}>
            <img src={i.product.imageUrl || i.product.image} alt={i.product.name} />
            <div>
              <h3>{i.product.name}</h3>
              <p>
                {money(i.product.price)} · Order {i.order.id}
              </p>
            </div>
            <Button
              variant={openKey === i.key ? undefined : "solid"}
              disabled={openKey === i.key}
              onClick={() => setOpenKey(i.key)}
            >
              Write a review
            </Button>
          </div>
        ))}
      </section>

      {chosen && (
        <ReviewForm
          key={chosen.key}
          choice={chosen}
          submit={submit}
          cancel={() => {
            setOpenKey("");
            if (params.get("order")) setParams({}, { replace: true });
          }}
        />
      )}
      {wanted && !chosen && !mine.some((r) => `${r.orderId}/${r.itemId}` === wanted) && (
        <p role="status" className="cu-panel">
          That product can’t be reviewed yet. Reviews open once the order is delivered.
        </p>
      )}

      <div className="cu-between">
        <h2>Your reviews</h2>
        <span className="cu-muted">
          {mine.length} {mine.length === 1 ? "review" : "reviews"}
        </span>
      </div>
      {mine.length === 0 && (
        <section className="cu-panel cu-empty">
          <h2>No reviews yet</h2>
          <p>Reviews you write will appear here and on the product page.</p>
        </section>
      )}
      {mine.map((r) => (
        <article className="cu-panel cu-order" key={r.id}>
          <div className="cu-between">
            <div className="cu-line">
              {r.product?.image && <img src={r.product.image} alt={r.itemName} />}
              <div>
                <h3>{r.itemName}</h3>
                <p>
                  <Stars value={r.rating} /> · {labels[r.rating - 1]}
                </p>
                <small>Order {r.orderId}</small>
              </div>
            </div>
            <span className="cu-badge">Verified purchase</span>
          </div>
          <p className="cu-complaint-text">{r.comment}</p>
          <div className="cu-between">
            <time dateTime={r.createdAt}>
              {new Date(r.createdAt).toLocaleString("en-IN")}
            </time>
            <Button onClick={() => remove(r.id)}>Delete review</Button>
          </div>
        </article>
      ))}
    </>
  );
}

function ReviewForm({ choice, submit, cancel }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const requestId = useRef(newId());
  const shown = hover || rating;

  function send(event) {
    event.preventDefault();
    if (locked.current) return;
    setError("");
    locked.current = true;
    setSending(true);
    try {
      submit({
        orderId: choice.order.id,
        productId: choice.product.id,
        rating,
        comment,
        requestId: requestId.current,
      });
    } catch (e) {
      setError(e.message);
      locked.current = false;
      setSending(false);
    }
  }

  return (
    <form className="cu-panel cu-form" onSubmit={send} aria-label="Write a review">
      <h2>Write a review</h2>
      <div className="cu-line">
        <img
          src={choice.product.imageUrl || choice.product.image}
          alt={choice.product.name}
        />
        <div>
          <h3>{choice.product.name}</h3>
          <p>Order {choice.order.id}</p>
        </div>
      </div>

      <fieldset className="cu-stars" onMouseLeave={() => setHover(0)}>
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className={n <= shown ? "on" : ""}
            onMouseEnter={() => setHover(n)}
          >
            <input
              type="radio"
              name="rating"
              value={n}
              checked={rating === n}
              onChange={() => setRating(n)}
              aria-label={`${n} ${n === 1 ? "star" : "stars"}: ${labels[n - 1]}`}
            />
            ★
          </label>
        ))}
        <span className="cu-muted">{shown ? labels[shown - 1] : "Select a rating"}</span>
      </fieldset>

      <label>
        Your review
        <textarea
          required
          minLength={reviewLimits.min}
          maxLength={reviewLimits.max}
          rows={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="What did you like or dislike? How was the quality and delivery?"
          aria-describedby="review-help"
        />
      </label>
      <p id="review-help" className="cu-muted">
        {comment.trim().length}/{reviewLimits.max} characters · Minimum{" "}
        {reviewLimits.min} characters.
      </p>

      {error && <p role="alert">{error}</p>}
      <div className="cu-actions">
        <Button variant="solid" type="submit" disabled={sending || !rating}>
          {sending ? "Posting…" : "Post review"}
        </Button>
        <Button onClick={cancel} disabled={sending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
