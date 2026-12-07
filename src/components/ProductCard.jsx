import { useState } from "react";
import { Link } from "react-router-dom";
import { useCustomer } from "../customer/CustomerContext.jsx";
import { formatPrice } from "../data.js";

export default function ProductCard({ product }) {
  const { add } = useCustomer();
  const [imgFailed, setImgFailed] = useState(false);

  const sellingPrice = product.price;
  const mrp = product.mrp || Math.round(sellingPrice * 1.35);
  const discount = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;
  const showPhoto = Boolean(product.imageUrl) && !imgFailed;

  return (
    <article className="card">
      <Link to={`/customer/product/${product.id}`} className="card-link">
        {/* phone-frame look, like the mockups in the inspo */}
        <div className="phone">
          <div className="phone-screen">
            {showPhoto ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                loading="lazy"
                onError={() => setImgFailed(true)}
              />
            ) : (
              product.emoji
            )}
          </div>
        </div>
      </Link>
      <div className="card-body">
        <Link to={`/customer/product/${product.id}`}>
          <h3>{product.name}</h3>
        </Link>
        {product.sellerName && <span className="card-seller">Sold by {product.sellerName}</span>}

        {/* Pricing & Discount breakdown */}
        <div className="price-block">
          <strong className="price-selling">{formatPrice(sellingPrice)}</strong>
          {mrp > sellingPrice && (
            <>
              <del className="price-mrp">{formatPrice(mrp)}</del>
              <span className="discount-tag">({discount}% OFF)</span>
            </>
          )}
        </div>

        <div className="meta">
          <span className="rating">
            <span className="stars">★</span>{" "}
            {product.rating != null ? Number(product.rating).toFixed(1) : "New"}
          </span>
          <span className="rating">
            {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
          </span>
        </div>

        <button className="btn btn-solid block" onClick={() => add(product.id)} disabled={!product.stock} aria-label={`Add ${product.name} to cart`}>
          {product.stock ? "Add to cart" : "Out of stock"}
        </button>
      </div>
    </article>
  );
}
