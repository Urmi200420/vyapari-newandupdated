// Seller orders (Orders and History pages). With the real backend (VITE_REAL_AUTH=true) these are the orders
// customers placed on this seller's products; otherwise the demo data is used as before.
import * as demo from "./index.js";

const REAL = import.meta.env.VITE_REAL_AUTH === "true";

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

export const getOrders = () => (REAL ? call("/api/seller/orders") : demo.getOrders());

export const updateOrderStatus = (id, status, reason = "") =>
  REAL
    ? call(`/api/seller/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason }) })
    : demo.updateOrderStatus(id, status, reason);

// Overview numbers (days = 7, 30 ... or 0 for all time), worked out by the backend from this seller's orders
export const getStats = (days = 30) => (REAL ? call(`/api/seller/stats?days=${days}`) : demo.getStats(days));
