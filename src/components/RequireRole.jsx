import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { storedRole } from "../api/session.js";

// Wrap a dashboard so only the right, logged-in, approved person can open it.
//   <RequireRole role="seller" to="/seller"><SellerDashboard /></RequireRole>
// With the real backend it asks the server who is logged in (GET /api/auth/me), so a
// stale browser value, a blocked seller or an expired session cannot get in.
// In demo mode (VITE_REAL_AUTH is not "true") it lets everyone through, like before.
const REAL = import.meta.env.VITE_REAL_AUTH === "true";

// strict: also in demo mode, require a real login (used for the customer area).
// returnTo: after logging in, come back to the page that was asked for.
export default function RequireRole({ role, to = "/login", strict = false, returnTo = false, children }) {
  const here = useLocation();
  const demoAllowed = !strict || storedRole() === role;
  const [state, setState] = useState(REAL ? "checking" : demoAllowed ? "ok" : "no");

  useEffect(() => {
    if (!REAL) return;
    let alive = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((me) => {
        if (!alive) return;
        if (me && String(me.role).toLowerCase() === role) {
          try {
            localStorage.setItem("vyapari_role", role);
            localStorage.setItem("vyapari_user", JSON.stringify({ ...me, role }));
          } catch {}
          setState("ok");
        } else {
          try {
            localStorage.removeItem("vyapari_role");
            localStorage.removeItem("vyapari_user");
          } catch {}
          setState("no");
        }
      })
      .catch(() => alive && setState("no"));
    return () => {
      alive = false;
    };
  }, [role]);

  if (state === "checking") return <p style={{ padding: "2rem", textAlign: "center" }}>Checking your login…</p>;
  if (state === "no" || (!REAL && !demoAllowed)) {
    const back = returnTo ? (to.includes("?") ? "&" : "?") + "next=" + encodeURIComponent(here.pathname + here.search) : "";
    return <Navigate to={to + back} replace />;
  }
  return children;
}