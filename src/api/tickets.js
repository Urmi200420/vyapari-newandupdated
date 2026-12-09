/*
  Support tickets: delivery person → admin, and customer → admin.
  Same idea as api/index.js — fake data in the browser now, real Spring Boot later.

  USE_MOCK = true  → tickets live in localStorage (key "vyapari_tickets_v1"),
                     so an admin screen on the same browser can read them too.
  USE_MOCK = false → real HTTP calls (see endpoints below). Change URLs HERE only.

  ─── JSON shape ────────────────────────────────────────────────────────────────
  Ticket {
    id, ref ("TKT-1001"),
    category, priority ("NORMAL" | "URGENT"),
    orderId (or ""),
    subject, message,
    status ("OPEN" | "IN_PROGRESS" | "RESOLVED"),
    adminReply (or ""),
    source ("DELIVERY" | "CUSTOMER"; old tickets without it count as DELIVERY),
    raisedBy, createdAt (ISO), updatedAt (ISO)
  }

  Customer (the Help & Support chat):
    POST  /api/customer/tickets       body { category, priority, orderId, subject, message } → Ticket
    GET   /api/customer/tickets       → [Ticket]  (only this customer's, newest first)

  Delivery person:
    POST  /api/delivery/tickets       body { category, priority, orderId, subject, message } → Ticket
    GET   /api/delivery/tickets       → [Ticket]  (only this person's, newest first)
  Admin:
    GET   /api/admin/tickets          → [Ticket]  (everyone's)
    PATCH /api/admin/tickets/{id}     body { status, adminReply } → Ticket
  ───────────────────────────────────────────────────────────────────────────────
*/

// Same VITE_USE_MOCK flag used by the rest of the app (api/index.js).
// Demo data (localStorage) is used unless .env says VITE_USE_MOCK=false.
const USE_MOCK = import.meta.env?.VITE_USE_MOCK !== "false";

const KEY  = "vyapari_tickets_v1";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Delivery partners pick from these. Customer reasons live in customer/bot.js.
export const CATEGORIES = [
  "Customer not reachable",
  "Wrong or incomplete address",
  "Payment / COD mismatch",
  "Vehicle breakdown or fuel",
  "Accident or safety issue",
  "Seller pickup problem",
  "Payout or earnings",
  "App problem",
  "Other",
];

export const STATUS_LABEL = {
  OPEN:        "Open",
  IN_PROGRESS: "In progress",
  RESOLVED:    "Resolved",
  CLOSED:      "Closed",
};

/* ── Mock (browser only) ───────────────────────────────────────────────────── */

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    throw new Error("Browser storage is full or blocked — ticket could not be saved.");
  }
}

const mock = {
  async raiseTicket(payload, riderName, source = "DELIVERY") {
    await wait(450);
    const list = load();
    const now  = new Date().toISOString();
    const ticket = {
      id:         Date.now(),
      ref:        `TKT-${1001 + list.length}`,
      ...payload,
      source,
      status:     "OPEN",
      adminReply: "",
      raisedBy:   riderName || (source === "CUSTOMER" ? "Customer" : "Delivery partner"),
      createdAt:  now,
      updatedAt:  now,
    };
    save([ticket, ...list]);
    return ticket;
  },

  // each screen only sees its own kind: riders see DELIVERY, customers see CUSTOMER
  async getMyTickets(source = "DELIVERY") {
    await wait(150);
    return load().filter((t) => (t.source || "DELIVERY") === source);
  },

  async getAllTickets() {
    await wait(150);
    return load();
  },

  async updateTicket(id, changes) {
    await wait(300);
    const list = load().map((t) =>
      t.id === id ? { ...t, ...changes, updatedAt: new Date().toISOString() } : t,
    );
    save(list);
    return list.find((t) => t.id === id) ?? null;
  },
};

/* ── Real backend ──────────────────────────────────────────────────────────── */

async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error((await res.text()) || `Request failed (${res.status})`);
  return res.status === 204 ? null : res.json();
}

const mine = (source) => (source === "CUSTOMER" ? "/api/customer/tickets" : "/api/delivery/tickets");

const http = {
  raiseTicket:  (payload, _name, source = "DELIVERY") => request(mine(source), { method: "POST", body: JSON.stringify(payload) }),
  getMyTickets: (source = "DELIVERY")                  => request(mine(source)),
  getAllTickets: ()        => request("/api/admin/tickets"),
  updateTicket: (id, ch)  => request(`/api/admin/tickets/${id}`, { method: "PATCH", body: JSON.stringify(ch) }),
};

/* ── Real backend, logged-in users (VITE_REAL_AUTH=true) ───────────────────── */
// POST /api/tickets { subject, message }, GET /api/tickets, GET /api/tickets/{id}.
// The backend knows who is logged in, so customer and delivery tickets both use these. The admin panel reads
// them from /api/admin/tickets (see api/liveTickets.js). The order number and URGENT flag ride along as the
// first lines of the message and are split off again here and in the admin panel.
const REAL = import.meta.env?.VITE_REAL_AUTH === "true";

const refOf = (id) => "TKT-" + (1000 + id);

function packMessage({ orderId, priority, message }) {
  const head = [];
  if (orderId) head.push("Order: " + orderId);
  if (priority === "URGENT") head.push("[URGENT]");
  return (head.length ? head.join("\n") + "\n\n" : "") + message;
}

export function unpackMessage(text = "") {
  let rest = text;
  let orderId = "";
  let priority = "NORMAL";
  const m = rest.match(/^Order: (.*)\n/);
  if (m) {
    orderId = m[1].trim();
    rest = rest.slice(m[0].length);
  }
  if (rest.startsWith("[URGENT]\n")) {
    priority = "URGENT";
    rest = rest.slice(9);
  }
  return { orderId, priority, message: rest.replace(/^\n+/, "") };
}

function fromServer(t, reply) {
  const u = unpackMessage(t.message);
  return {
    id: t.id,
    ref: refOf(t.id),
    category: t.subject,
    priority: u.priority,
    orderId: u.orderId,
    subject: t.subject,
    message: u.message,
    status: t.status,
    adminReply: reply?.message || "",
    source: t.role,
    raisedBy: t.raisedBy?.name || "",
    createdAt: t.createdAt,
    updatedAt: reply?.createdAt || t.updatedAt,
  };
}

const liveHttp = {
  async raiseTicket(payload) {
    const subject = (payload.subject || payload.category || "").trim().slice(0, 120);
    const t = await request("/api/tickets", {
      method: "POST",
      body: JSON.stringify({ subject, message: packMessage(payload) }),
    });
    return fromServer(t);
  },

  async getMyTickets() {
    const list = await request("/api/tickets");
    // the list has no replies, so open the ones the admin has touched to show the answer
    const touched = list.filter((t) => t.status !== "OPEN").slice(0, 20);
    const details = await Promise.all(touched.map((t) => request("/api/tickets/" + t.id).catch(() => null)));
    const lastReply = new Map();
    details.forEach((d) => {
      const r = d && (d.replies || []).filter((x) => x.fromAdmin).at(-1);
      if (r) lastReply.set(d.id, r);
    });
    return list.map((t) => fromServer(t, lastReply.get(t.id)));
  },

  async getAllTickets() { return []; },
  async updateTicket() { throw new Error("Use the admin panel to answer tickets."); },
};

/* ── Exports ───────────────────────────────────────────────────────────────── */

const impl = REAL ? liveHttp : USE_MOCK ? mock : http;

// .bind(impl) keeps `this` correct if mock methods ever reference it
export const raiseTicket  = impl.raiseTicket .bind(impl); // ({category,priority,orderId,subject,message}, name?, source?) → Ticket
export const getMyTickets = impl.getMyTickets.bind(impl); // (source = "DELIVERY" | "CUSTOMER") → [Ticket]
export const getAllTickets = impl.getAllTickets.bind(impl); // (admin) → [Ticket]
export const updateTicket = impl.updateTicket.bind(impl); // (admin) (id, {status,adminReply}) → Ticket