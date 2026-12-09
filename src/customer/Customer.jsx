import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from "react-router-dom";
import Button from "../components/GlassButton.jsx";
import { categories } from "./data.js";
import { placeOrder, BYPASS_LOGIN } from "./store.js";
import { useCustomer } from "./CustomerContext.jsx";
import { REAL as REAL_ORDERS, placeOrderOnServer } from "../api/orders.js";
import { notifyCatalogChanged } from "../api/catalog.js";
import { Heading, Empty } from "./shared.jsx";
import { Shop, ProductDetails } from "./Catalog.jsx";
import { Cart, Checkout } from "./Shopping.jsx";
import { Profile } from "./Account.jsx";
import { OrderList, OrderDetails } from "./Orders.jsx";
import { Overview } from "./Overview.jsx";
import { Info } from "./Info.jsx";
import Support from "./Support.jsx";
import "./customer.css";

const paths = [
  ["", "Dashboard"],
  ["shop", "Shop"],
  ["categories", "Categories"],
  ["cart", "Cart"],
  ["orders", "My Orders"],
  ["history", "Order History"],
  ["profile", "Profile"],
  ["help", "Help & Support"],
  ["about", "About Us"],
  ["contact", "Contact Us"],
  ["faq", "FAQs"],
  ["policies", "Customer Policies"],
];

export default function Customer() {
  const {
    state,
    update,
    add,
    notify,
    storageError,
    requestDemo,
    products,
    sellers,
    catalogLoading,
    catalogError,
    refreshCatalog,
  } = useCustomer();
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const lock = useRef(false);

  useEffect(() => {
    setMenu(false);
    lock.current = false;
  }, [location.pathname]);

  const registered = state.mode === "registered";

  const view = (id) =>
    update((s) => ({
      ...s,
      viewed: [id, ...s.viewed.filter((i) => i !== id)].slice(0, 8),
    }));

  const submit = async (addressId) => {
    if (lock.current) return;
    try {
      lock.current = true;
      const result = placeOrder(state, addressId, products); // checks the cart and address first
      let order = result.order;
      if (REAL_ORDERS) {
        // real backend: the seller gets the order and the stock goes down
        const address = state.addresses.find((a) => a.id === addressId);
        const server = await placeOrderOnServer(address, order.items);
        order = {
          ...order,
          id: server.ref,
          serverRef: server.ref,
          subtotal: server.subtotal,
          delivery: server.delivery,
          total: server.total,
        };
        update((s) => ({ ...s, cart: [], orders: [order, ...s.orders] }));
        refreshCatalog({ silent: true });
        notifyCatalogChanged();
      } else {
        update(result.state);
      }
      navigate(`/customer/success/${order.id}`, { replace: true });
      notify(REAL_ORDERS ? "Your order has been placed." : "Your demo order has been placed.");
    } catch (e) {
      lock.current = false;
      notify(e.message);
      if (REAL_ORDERS) refreshCatalog({ silent: true });
    }
  };

  const guard = (element) =>
    registered ? (
      element
    ) : (
      <section className="cu-panel cu-empty">
        <h2>Your customer space awaits.</h2>
        <p>
          Switch to Registered User demo mode to access shopping and account
          features.
        </p>
        <Button variant="solid" onClick={requestDemo}>
          Login / Signup demo
        </Button>
      </section>
    );

  return (
    <div className="cu-shell">
      <aside className={`cu-sidebar glass-panel ${menu ? "cu-open" : ""}`}>
        <div className="cu-between">
          <Link className="logo" to="/">
            Vyapari
          </Link>
          <button
            className="cu-close"
            onClick={() => setMenu(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>
        <p className="cu-muted">Your everyday marketplace</p>
        <nav aria-label="Customer navigation">
          {paths.map(([path, label]) => (
            <NavLink end key={path} to={`/customer${path ? `/${path}` : ""}`}>
              {label}
              {path === "cart" && registered
                ? ` (${state.cart.reduce((n, c) => n + c.quantity, 0)})`
                : ""}
            </NavLink>
          ))}
        </nav>
        <div className="cu-side-foot">
          <p className="cu-muted">Live seller catalog · Demo checkout</p>
          <Button to="/">Back to homepage</Button>
          {registered && !BYPASS_LOGIN && (
            <Button
              onClick={() => {
                update((s) => ({ ...s, mode: "guest" }));
                navigate("/customer");
                notify("Switched to Guest mode.");
              }}
            >
              Logout
            </Button>
          )}
        </div>
      </aside>
      {menu && (
        <button
          aria-label="Close navigation"
          className="cu-scrim"
          onClick={() => setMenu(false)}
        />
      )}
      <main className="cu-main">
        <header className="cu-topbar glass-panel">
          <button
            className="cu-menu btn glass"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <span>Customer {registered ? "dashboard" : "store"}</span>
          {!BYPASS_LOGIN && (
            <label className="cu-mode">
              Demo mode
              <select
                aria-label="Demo mode"
                value={state.mode}
                onChange={(e) =>
                  update((s) => ({ ...s, mode: e.target.value }))
                }
              >
                <option value="guest">Guest</option>
                <option value="registered">Registered User</option>
              </select>
            </label>
          )}
          <Link
            to="/customer/cart"
            className="btn glass"
            style={{ marginLeft: "auto" }}
          >
            Cart (
            {registered ? state.cart.reduce((n, c) => n + c.quantity, 0) : 0})
          </Link>
        </header>
        {storageError && (
          <p role="alert" className="cu-panel">
            Browser storage is unavailable. Changes will last only for this
            visit.
          </p>
        )}
        {catalogError && (
          <div role="alert" className="cu-panel cu-between">
            <span>{catalogError}</span>
            <Button onClick={() => refreshCatalog()}>Retry</Button>
          </div>
        )}
        <Routes>
          <Route
            index
            element={
              <Overview
                state={state}
                add={add}
                products={products}
                catalogLoading={catalogLoading}
              />
            }
          />
          <Route
            path="dashboard"
            element={
              <Overview
                state={state}
                add={add}
                products={products}
                catalogLoading={catalogLoading}
              />
            }
          />
          <Route
            path="shop"
            element={
              <Shop
                add={add}
                products={products}
                sellers={sellers}
                catalogLoading={catalogLoading}
              />
            }
          />
          <Route
            path="categories"
            element={
              <>
                <Heading eyebrow="Something for every day">
                  Explore the categories.
                </Heading>
                <div className="cu-categories">
                  {categories.slice(1).map((c) => (
                    <Link
                      className="cu-panel"
                      key={c.id}
                      to={`/customer/shop?category=${c.id}`}
                    >
                      <h2>{c.label}</h2>
                      <p>
                        {products.filter((p) => p.category === c.id).length}{" "}
                        products →
                      </p>
                    </Link>
                  ))}
                </div>
              </>
            }
          />
          <Route
            path="product/:id"
            element={
              <ProductDetails
                add={add}
                view={view}
                products={products}
                sellers={sellers}
                catalogLoading={catalogLoading}
              />
            }
          />
          <Route
            path="cart"
            element={guard(
              <Cart
                state={state}
                update={update}
                notify={notify}
                products={products}
                sellers={sellers}
              />,
            )}
          />
          <Route
            path="checkout"
            element={guard(
              <Checkout
                state={state}
                update={update}
                notify={notify}
                submit={submit}
                products={products}
              />,
            )}
          />
          <Route
            path="orders"
            element={guard(<OrderList state={state} active />)}
          />
          <Route path="history" element={guard(<OrderList state={state} />)} />
          <Route
            path="order/:id"
            element={guard(<OrderDetails state={state} />)}
          />
          <Route
            path="success/:id"
            element={guard(<OrderDetails state={state} success />)}
          />
          <Route
            path="profile"
            element={guard(
              <Profile state={state} update={update} notify={notify} />,
            )}
          />
          <Route path="help" element={<Support state={state} notify={notify} />} />
          {["about", "contact", "faq", "policies"].map((page) => (
            <Route
              key={page}
              path={page}
              element={<Info page={page} notify={notify} />}
            />
          ))}
          <Route path="*" element={<Empty title="Page not found" />} />
        </Routes>
        <footer className="cu-footer">
          <Link to="/">Vyapari</Link>
          <span>Everyday essentials. Independent sellers.</span>
          <Link to="/customer/faq">FAQs</Link>
          <Link to="/customer/policies">Policies</Link>
        </footer>
      </main>
    </div>
  );
}
