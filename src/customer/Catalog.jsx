import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Button from "../components/GlassButton.jsx";
import {
  products as fallbackProducts,
  categories,
  sellers as fallbackSellers,
  money,
} from "./data.js";
import { Heading, Empty, ProductCard, ProductImage } from "./shared.jsx";
import { filterProducts } from "./filters.js";
import { useCustomer } from "./CustomerContext.jsx";
import { reviewableItems, reviewsForProduct } from "./reviewService.js";

export function Shop({
  add,
  products = fallbackProducts,
  sellers = fallbackSellers,
  catalogLoading = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const initial = new URLSearchParams(location.search).get("category") || "all";
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initial);
  const [seller, setSeller] = useState("all");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState("featured");
  const [minBadInput, setMinBadInput] = useState(false);
  const [maxBadInput, setMaxBadInput] = useState(false);
  useEffect(() => setCategory(initial), [initial]);
  const { list, errors, valid } = filterProducts(products, {
    query,
    category,
    seller,
    min,
    max,
    sort,
    minBadInput,
    maxBadInput,
  });
  return (
    <>
      <Heading eyebrow="Your everyday marketplace">
        Find your next favourite.
      </Heading>
      <section className="cu-panel cu-filters">
        <label>
          Search products
          <input
            type="search"
            placeholder="Product or seller name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {sellers.length > 0 && (
          <label>
            Seller
            <select value={seller} onChange={(e) => setSeller(e.target.value)}>
              <option value="all">All sellers ({sellers.length})</option>
              {sellers.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Min price
          <input
            type="number"
            min="0"
            step="any"
            aria-invalid={Boolean(errors.min || errors.range)}
            aria-describedby={!valid ? "price-filter-error" : undefined}
            value={min}
            onChange={(e) => {
              setMin(e.target.value);
              setMinBadInput(e.target.validity.badInput);
            }}
          />
        </label>
        <label>
          Max price
          <input
            type="number"
            min="0"
            step="any"
            aria-invalid={Boolean(errors.max || errors.range)}
            aria-describedby={!valid ? "price-filter-error" : undefined}
            value={max}
            onChange={(e) => {
              setMax(e.target.value);
              setMaxBadInput(e.target.validity.badInput);
            }}
          />
        </label>
        <label>
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="asc">Price: Low to High</option>
            <option value="desc">Price: High to Low</option>
          </select>
        </label>
        <Button
          onClick={() => {
            setQuery("");
            setCategory("all");
            setSeller("all");
            setMin("");
            setMax("");
            setSort("featured");
            setMinBadInput(false);
            setMaxBadInput(false);
            navigate(location.pathname, { replace: true });
          }}
        >
          Reset filters
        </Button>
      </section>
      {!valid ? (
        <p id="price-filter-error" role="alert">
          {errors.range || errors.min || errors.max} Correct the price filters
          to view matching products.
        </p>
      ) : (
        <p className="cu-muted" role="status" aria-live="polite">
          {catalogLoading && products.length === 0
            ? "Loading seller products..."
            : `${list.length} ${list.length === 1 ? "product" : "products"} · Free delivery from ₹999`}
        </p>
      )}
      <div className="cu-grid">
        {list.map((p) => (
          <ProductCard key={p.id} p={p} add={add} />
        ))}
      </div>
      {valid && !catalogLoading && !list.length && (
        <Empty title={products.length ? "No matches yet" : "No seller products yet"}>
          {products.length
            ? "Try another search or reset your filters."
            : "Products published by sellers will appear here automatically."}
        </Empty>
      )}
    </>
  );
}

export function ProductDetails({
  add,
  view,
  products = fallbackProducts,
  sellers = fallbackSellers,
  catalogLoading = false,
}) {
  const { id } = useParams();
  const { state } = useCustomer();
  const p = products.find((p) => String(p.id) === String(id));
  const [quantity, setQuantity] = useState(1);
  const navigate = useNavigate();
  useEffect(() => {
    if (p) view(p.id);
    setQuantity(1);
  }, [id, p?.id]);
  if (catalogLoading && !p) {
    return (
      <section className="cu-panel cu-empty">
        <h2>Loading product...</h2>
      </section>
    );
  }
  if (!p) return <Empty title="Product not found" />;
  const matchedSeller = sellers.find((s) => String(s.id) === String(p.sellerId));
  const seller = {
    name: p.sellerName || matchedSeller?.name || "Vyapari Seller",
    location: p.sellerCity || matchedSeller?.location || "India",
    rating: matchedSeller?.rating ?? 4.8,
  };
  const posted = reviewsForProduct(state, p.id).map((r) => ({
    name: r.customer,
    rating: r.rating,
    date: r.createdAt.slice(0, 10),
    comment: r.comment,
    key: r.id,
    verified: true,
  }));
  const reviews = [...posted, ...(Array.isArray(p.reviews) ? p.reviews : [])];
  const toReview = reviewableItems(state).find(
    (i) => String(i.product.id) === String(p.id) && !i.review,
  );
  const specs = p.specifications || {
    Seller: seller.name,
    Category: categories.find((c) => c.id === p.category)?.label || p.category,
  };
  return (
    <>
      <Link to="/customer/shop">← Back to shop</Link>
      <div className="cu-split cu-detail">
        <ProductImage p={p} />
        <section className="cu-panel">
          <Heading eyebrow={categories.find((c) => c.id === p.category)?.label}>
            {p.name}
          </Heading>
          <p>{p.description}</p>
          <h2>
            {money(p.price)} {p.mrp > p.price && <s>{money(p.mrp)}</s>}
          </h2>
          <p>
            {p.rating != null ? `★ ${Number(p.rating).toFixed(1)}` : "★ New"} ·{" "}
            {reviews.length} customer {reviews.length === 1 ? "review" : "reviews"}
          </p>
          <p>{p.stock ? `In stock · ${p.stock} available` : "Out of stock"}</p>
          <label>
            Quantity
            <input
              aria-label="Product quantity"
              type="number"
              min="1"
              max={p.stock || 1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
          </label>
          <div className="cu-actions">
            <Button
              variant="solid"
              disabled={!p.stock}
              onClick={() => add(p.id, quantity)}
            >
              Add to Cart
            </Button>
            <Button
              disabled={!p.stock}
              onClick={() => {
                if (add(p.id, quantity)) navigate("/customer/checkout");
              }}
            >
              Buy Now
            </Button>
          </div>
          <h3>Sold by {seller.name}</h3>
          <p>
            {seller.location} · ★ {seller.rating}
          </p>
        </section>
      </div>
      <div className="cu-split">
        <section className="cu-panel">
          <h2>Product specifications</h2>
          <dl>
            {Object.entries(specs).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="cu-panel">
          <div className="cu-between">
            <h2>Customer reviews</h2>
            {toReview && (
              <Button
                variant="solid"
                to={`/customer/reviews?order=${encodeURIComponent(toReview.order.id)}&product=${encodeURIComponent(p.id)}`}
              >
                Write a review
              </Button>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="cu-muted">No customer reviews yet for this listing.</p>
          ) : (
            reviews.map((r) => (
              <article className="cu-review" key={r.key || r.name}>
                <b>
                  {r.name} · {"★".repeat(r.rating)}
                  {r.verified && <span className="cu-muted"> · Verified purchase</span>}
                </b>
                <time dateTime={r.date}>{r.date}</time>
                <p>{r.comment}</p>
              </article>
            ))
          )}
        </section>
      </div>
    </>
  );
}
