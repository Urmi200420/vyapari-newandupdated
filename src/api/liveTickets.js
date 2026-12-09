// Admin panel <-> backend tickets (VITE_REAL_AUTH=true).
import { unpackMessage } from "./tickets.js";

export const REAL = import.meta.env.VITE_REAL_AUTH === "true";

async function call(url, options = {}) {
  const res = await fetch(url, { credentials: "include", headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed (" + res.status + ")");
  return data;
}

export async function fetchAdminTickets() {
  const page = await call("/api/admin/tickets?page=0&size=100");
  return (page.items || page.content || []).map((t) => {
    const u = unpackMessage(t.message);
    return {
    id: "TKT-" + (1000 + t.id),
    liveId: t.id,
    userType: String(t.role).toLowerCase(),
    raisedBy: t.raisedBy?.name ? t.raisedBy.name + (t.raisedBy.shopName ? " · " + t.raisedBy.shopName : "") : "User",
    raisedById: "",
    subject: t.subject,
    description: u.message,
    topic: t.role === "SELLER" ? "Contact admin" : t.subject,
    orderId: u.orderId,
    priority: u.priority === "URGENT" ? "URGENT" : "MEDIUM",
    status: t.status,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    resolvedAt: t.status === "RESOLVED" || t.status === "CLOSED" ? t.updatedAt : null,
    notes: [],
    source: "live",
    };
  });
}

export function saveAdminTicket(liveId, { status, reply }) {
  if (reply && reply.trim()) return call(`/api/admin/tickets/${liveId}/reply`, { method: "POST", body: JSON.stringify({ message: reply.trim(), status }) });
  if (status) return call(`/api/admin/tickets/${liveId}/status`, { method: "POST", body: JSON.stringify({ status }) });
  return Promise.resolve();
}