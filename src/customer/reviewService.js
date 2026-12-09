import { newId } from "./store.js";

export const reviewLimits = { min: 10, max: 1000 };

const isDelivered = (order) => order.status === "Delivered";

// Every delivered order line, with the review already written for it (if any).
export function reviewableItems(state) {
  const mine = (state.reviews || []).filter(
    (r) => r.customerId === state.customerId,
  );
  return state.orders.filter(isDelivered).flatMap((order) =>
    order.items.map((product) => ({
      key: `${order.id}/${product.id}`,
      order,
      product,
      review: mine.find(
        (r) => r.orderId === order.id && String(r.itemId) === String(product.id),
      ),
    })),
  );
}

export function createReview(state, input) {
  if (state.mode !== "registered")
    throw Error("Registered demo mode is required to write a review.");
  if (!input.requestId) throw Error("This review could not be identified. Try again.");
  const existing = (state.reviews || []).find(
    (r) => r.requestId === input.requestId,
  ); // same submission sent twice
  if (existing) return { state, review: existing };

  const order = state.orders.find((o) => o.id === input.orderId);
  if (!order) throw Error("Choose a product from one of your orders.");
  if (!isDelivered(order))
    throw Error("You can review a product once its order has been delivered.");
  const product = order.items.find(
    (p) => String(p.id) === String(input.productId),
  );
  if (!product) throw Error("That product is not part of the selected order.");
  if (
    (state.reviews || []).some(
      (r) =>
        r.customerId === state.customerId &&
        r.orderId === order.id &&
        String(r.itemId) === String(product.id),
    )
  )
    throw Error("You have already reviewed this product for this order.");

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw Error("Please choose a rating from 1 to 5 stars.");
  const comment = String(input.comment ?? "").trim();
  if (comment.length < reviewLimits.min)
    throw Error(`Please write at least ${reviewLimits.min} characters.`);
  if (comment.length > reviewLimits.max)
    throw Error(`Reviews can be at most ${reviewLimits.max} characters.`);

  // Same field names the seller's Reviews page already reads
  // (id, itemId, itemName, rating, comment, customer, createdAt).
  const review = {
    id: `REV-${newId()}`,
    requestId: input.requestId,
    customerId: state.customerId,
    customer: state.profile?.name || "Vyapari customer",
    orderId: order.id,
    itemId: product.id,
    itemName: product.name,
    product: {
      id: product.id,
      name: product.name,
      image: product.imageUrl || product.image || "",
    },
    rating,
    comment,
    verified: true,
    createdAt: new Date().toISOString(),
  };
  return { state: { ...state, reviews: [review, ...(state.reviews || [])] }, review };
}

export function deleteReview(state, id) {
  const review = (state.reviews || []).find(
    (r) => r.id === id && r.customerId === state.customerId,
  );
  if (!review) throw Error("Review not found.");
  return { ...state, reviews: state.reviews.filter((r) => r.id !== id) };
}

export const reviewsForProduct = (state, productId) =>
  (state.reviews || []).filter((r) => String(r.itemId) === String(productId));
