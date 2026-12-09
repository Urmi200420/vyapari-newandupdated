import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Button from "../components/GlassButton.jsx";
import { isCustomerSession } from "../api/session.js";
import {
  extractSellers,
  fetchPublicCatalog,
  subscribeCatalogChanges,
} from "../api/catalog.js";
import { addItem, loadState, parseState, storageKey } from "./store.js";
import { REAL as REAL_ORDERS, fetchMyOrders, applyServerOrders } from "../api/orders.js";
import "./customer.css";

const CustomerContext = createContext(null);
const sessionMode = () => (isCustomerSession() ? "registered" : "guest");

export function CustomerProvider({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState(() => ({ ...loadState(), mode: sessionMode() }));
  const current = useRef(state);
  const [storageError, setStorageError] = useState(false);
  const [toast, notify] = useState("");
  const [prompt, setPrompt] = useState(null); // null = closed, otherwise the page to open after login
  const requestLogin = useCallback((next = "/customer") => setPrompt(next), []);

  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const catalogRef = useRef(products);
  catalogRef.current = products;

  const refreshCatalog = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setCatalogLoading(true);
    try {
      const list = await fetchPublicCatalog();
      setProducts(list);
      catalogRef.current = list;
      setCatalogError("");
    } catch (err) {
      setCatalogError(err.message || "Could not load products.");
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
    return subscribeCatalogChanges(() => {
      refreshCatalog({ silent: true });
    });
  }, [refreshCatalog]);

  const sellers = useMemo(() => extractSellers(products), [products]);

  // Commit once outside React's state updater, including in StrictMode.
  const update = useCallback((change, options = {}) => {
    const next = {
      ...(typeof change === "function" ? change(current.current) : change),
      mode: sessionMode(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event("vyapari-customer-state"));
      setStorageError(false);
    } catch {
      setStorageError(true);
      if (options.requirePersistence)
        throw Error(
          "Your browser could not save this complaint. Remove supporting images or free some site storage, then try again.",
        );
    }
    current.current = next;
    setState(next);
    return next;
  }, []);

  // login / logout changes the mode (also when it happens in another tab)
  const syncMode = useCallback(() => {
    const mode = sessionMode();
    if (current.current.mode !== mode) {
      current.current = { ...current.current, mode };
      setState(current.current);
    }
  }, []);
  useEffect(syncMode, [pathname, syncMode]);
  useEffect(() => {
    const onRole = (event) => {
      if (event.key === "vyapari_role" || event.key === null) syncMode();
    };
    window.addEventListener("storage", onRole);
    window.addEventListener("focus", syncMode);
    return () => {
      window.removeEventListener("storage", onRole);
      window.removeEventListener("focus", syncMode);
    };
  }, [syncMode]);

  useEffect(() => {
    const sync = (event) => {
      if (event.key !== storageKey || event.storageArea !== localStorage)
        return;
      const parsed =
        event.newValue === null ? loadState() : parseState(event.newValue);
      if (parsed) {
        const next = { ...parsed, mode: sessionMode() };
        current.current = next;
        setState(next);
      }
    };
    const localSync = () => {
      const next = { ...loadState(), mode: sessionMode() };
      current.current = next;
      setState(next);
    };
    window.addEventListener("storage", sync);
    window.addEventListener("vyapari-customer-state", localSync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("vyapari-customer-state", localSync);
    };
  }, []);

  // real backend: bring the seller's progress on each order into "My orders"
  useEffect(() => {
    if (!REAL_ORDERS) return;
    let stop = false;
    const sync = async () => {
      try {
        const list = await fetchMyOrders();
        if (stop) return;
        const next = applyServerOrders(current.current, list);
        if (next !== current.current) update(next);
      } catch {
        /* not logged in as a customer, or the server is off: keep what we have */
      }
    };
    sync();
    const timer = setInterval(sync, 30000);
    window.addEventListener("focus", sync);
    return () => {
      stop = true;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [update]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const add = useCallback(
    (id, amount = 1) => {
      try {
        update((s) => addItem(s, id, amount, catalogRef.current));
        notify("Added to your cart.");
        return true;
      } catch (error) {
        notify(error.message);
        return false;
      }
    },
    [update],
  );

  return (
    <CustomerContext.Provider
      value={{
        state,
        update,
        add,
        notify,
        storageError,
        requestLogin,
        requestDemo: () => requestLogin("/customer"),
        products,
        sellers,
        catalogLoading,
        catalogError,
        refreshCatalog,
      }}
    >
      {children}
      {toast && (
        <div role="status" className="cu-toast glass-panel">
          {toast}
          <button aria-label="Dismiss notification" onClick={() => notify("")}>
            ×
          </button>
        </div>
      )}
      {prompt && (
        <LoginPrompt
          close={() => setPrompt(null)}
          login={() => {
            const next = prompt;
            setPrompt(null);
            navigate(`/login?next=${encodeURIComponent(next)}`);
          }}
        />
      )}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context)
    throw Error("Customer components must be inside CustomerProvider.");
  return context;
}

function LoginPrompt({ close, login }) {
  const ref = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    ref.current.showModal();
    return () => before?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      className="cu-modal"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <button
        className="cu-modal-close"
        aria-label="Close dialog"
        onClick={close}
      >
        ×
      </button>
      <p className="eyebrow">Welcome to Vyapari</p>
      <h2>Log in to continue.</h2>
      <p>
        You can browse and fill your cart without an account. To open your
        cart, check out and track orders, please log in or create a free
        account.
      </p>
      <Button variant="solid" onClick={login}>
        Log in / Sign up
      </Button>
      <Button onClick={close}>Keep browsing</Button>
    </dialog>
  );
}
