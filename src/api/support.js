// Support tickets ("Contact admin"). With the real backend (VITE_REAL_AUTH=true) a ticket is saved in the
// database, so the admin panel can read it. Otherwise it uses the demo data as before.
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

export const sendTicket = (subject, message) =>
  REAL ? call("/api/tickets", { method: "POST", body: JSON.stringify({ subject, message }) }) : demo.sendTicket(subject, message);

// for a "My tickets" list later
export const getMyTickets = () => (REAL ? call("/api/tickets") : Promise.resolve([]));
export const getMyTicket = (id) => (REAL ? call(`/api/tickets/${id}`) : Promise.resolve(null));
