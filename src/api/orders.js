// Customer checkout and order tracking through the real backend (VITE_REAL_AUTH=true).
//   POST /api/customer/orders   places the order (the seller sees it at once, stock goes down)
//   GET  /api/customer/orders   my orders with the seller's progress
// Without the real backend nothing here runs and the customer dashboard keeps its demo behaviour.
export const REAL = import.meta.env?.VITE_REAL_AUTH === "true";

async function call(path, options = {}) {
  let res;
  try {
    res = await fetch(path, { credentials: "include", headers: { "Content-Type": "application/json" }, ...options });
  } catch {
    throw new Error("Could not reach the server");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new Error("Please log in again.");
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

// address = one of the customer's saved addresses, lines = [{ id, quantity }]
export const placeOrderOnServer = (address, lines) =>
  call("/api/customer/orders", {
    method: "POST",
    body: JSON.stringify({
      address: {
        name: address.name,
        phone: address.phone,
        house: address.house,
        street: address.street,
        city: address.city,
        state: address.state,
        pin: address.pin,
      },
      items: lines.map((l) => ({ itemId: l.id, quantity: l.quantity })),
    }),
  });

export const fetchMyOrders = () => call("/api/customer/orders");

// what the customer sees for each step the seller takes
const SELLER_TO_CUSTOMER = {
  PENDING: "Order Placed",
  PACKED: "Processing",
  READY_FOR_PICKUP: "Dispatched",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
};
const ORDER = ["PENDING", "PACKED", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED"];

// One checkout can have several sellers: show the slowest one that is still going; "Cancelled" only if all rejected.
export function customerStatus(parts) {
  const live = parts.filter((p) => p.status !== "REJECTED");
  if (!live.length) return "Cancelled";
  const slowest = live.reduce((a, b) => (ORDER.indexOf(b.status) < ORDER.indexOf(a.status) ? b : a));
  return SELLER_TO_CUSTOMER[slowest.status] || "Order Placed";
}

// Pure: copy the seller's progress into the customer's saved orders. Returns the same object if nothing changed.
export function applyServerOrders(state, serverOrders) {
  const byRef = new Map(serverOrders.map((o) => [o.ref, o]));
  let changed = false;
  const orders = state.orders.map((o) => {
    const s = o.serverRef && byRef.get(o.serverRef);
    if (!s) return o;
    const status = customerStatus(s.parts);
    const sellers = s.parts.map((p) => ({ name: p.sellerName, status: p.status, reason: p.rejectReason }));
    if (o.status === status && JSON.stringify(o.sellers) === JSON.stringify(sellers)) return o;
    changed = true;
    return { ...o, status, sellers };
  });
  return changed ? { ...state, orders } : state;
}
