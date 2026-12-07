import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { buildSeed } from "./data/seed.js";
import { loadDb, saveDb, readExternalTickets, importExternalTickets, updateTicket, STORAGE_KEY } from "./data/store.js";
import { REAL, fetchAdminTickets, saveAdminTicket } from "../api/liveTickets.js";

/*
  Holds the admin dataset for every admin screen.
    const { db, run, notify } = useAdmin();
    run(approveSeller, id)   → applies a store action, saves it, shows a toast; returns true on success
*/
const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

export function AdminProvider({ children }) {
  const [db, setDb] = useState(() => loadDb());
  const [toasts, setToasts] = useState([]);
  const dbRef = useRef(db);

  useEffect(() => {
    dbRef.current = db;
    saveDb(db);
  }, [db]);

  const notify = useCallback((text, tone = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const commit = (next) => {
    dbRef.current = next;
    setDb(next);
  };

  const run = useCallback(
    (action, ...args) => {
      const res = action(dbRef.current, ...args);
      if (!res.error) commit(res.db);
      // a ticket that lives in the database: save the admin's change there too
      if (REAL && action === updateTicket && !res.error) {
        const t = res.db.tickets.find((x) => x.id === args[0]);
        if (t?.liveId) {
          const [changes, note] = [args[1] || {}, args[2]];
          saveAdminTicket(t.liveId, { status: changes.status, priority: changes.priority, reply: note })
            .catch((e) => notify("Could not save to the server: " + e.message, "error"));
        }
      }
      if (res.message) notify(res.message, res.error ? "error" : "ok");
      return !res.error;
    },
    [notify]
  );

  const reset = useCallback(() => {
    commit(buildSeed(Date.now()));
    notify("Demo data reset to the original sample.");
  }, [notify]);

  // copy tickets raised in the customer / seller / delivery dashboards on this browser
  useEffect(() => {
    let first = true;
    const sync = () => {
      const next = importExternalTickets(dbRef.current, readExternalTickets());
      if (next) {
        const added = next.tickets.length - dbRef.current.tickets.length;
        commit(next);
        if (!first) notify(added === 1 ? "1 new ticket arrived from another dashboard." : added + " new tickets arrived from other dashboards.");
      }
      first = false;
    };
    sync();
    const onStorage = (e) => e.key !== STORAGE_KEY && sync();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
    };
  }, [notify]);

  // real backend: load every ticket from the database (now, every 20 seconds, and when the tab is focused)
  useEffect(() => {
    if (!REAL) return;
    let first = true;
    const load = async () => {
      try {
        const live = await fetchAdminTickets();
        const old = new Map(dbRef.current.tickets.filter((t) => t.liveId).map((t) => [t.liveId, t]));
        const merged = live.map((t) => {
          const prev = old.get(t.liveId);
          return { ...t, notes: prev?.notes || [], priority: prev?.priority || t.priority };
        });
        const others = dbRef.current.tickets.filter((t) => !t.liveId && t.source !== "live");
        const next = [...merged, ...others].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const added = merged.length - old.size;
        commit({ ...dbRef.current, tickets: next });
        if (!first && added > 0) notify(added === 1 ? "1 new ticket arrived." : added + " new tickets arrived.");
      } catch { /* not logged in as admin yet, or backend off: keep what we have */ }
      first = false;
    };
    load();
    const timer = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => { clearInterval(timer); window.removeEventListener("focus", load); };
  }, [notify]);

  return (
    <AdminCtx.Provider value={{ db, run, notify, reset }}>
      {children}
      <div className="ad-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={"ad-toast glass-panel" + (t.tone === "error" ? " is-error" : "")}>
            <span>{t.tone === "error" ? "⚠️" : "✓"}</span>
            {t.text}
          </div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}