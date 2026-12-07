import { categories } from "../data.js";
import * as demo from "./index.js";

const REAL = import.meta.env.VITE_REAL_AUTH === "true";

const VIBES = {
  veggies: "groceries",
  electronics: "gadgets",
  clothing: "fashion",
  footwear: "fashion",
  home: "groceries",
  books: "books",
  beauty: "beauty",
  sports: "gadgets",
  toys: "books",
};

const CHANNEL_NAME = "vyapari-catalog";
const EVENT_NAME = "vyapari-catalog-changed";

export function normalizeProduct(item) {
  const cat = categories.find((c) => c.id === item.category);
  const emoji = item.emoji || cat?.icon || "📦";
  const price = Number(item.price) || 0;
  const mrp = Number(item.mrp) > 0 ? Number(item.mrp) : price;
  const stock = Number(item.stock ?? 0);
  const sellerName = item.sellerName || item.shopName || "Vyapari Seller";
  const sellerCity = item.sellerCity || "";
  const imageUrl = item.imageUrl || "";

  return {
    ...item,
    id: Number.isFinite(Number(item.id)) ? Number(item.id) : item.id,
    mrp,
    price,
    stock,
    emoji,
    imageUrl,
    image: imageUrl || item.image || `/vibes/${VIBES[item.category] || "groceries"}.jpg`,
    description:
      item.description ||
      `${item.name}, offered by ${sellerName} on Vyapari.`,
    sellerId: item.sellerId ?? "local",
    sellerName,
    sellerCity,
    rating: typeof item.rating === "number" ? item.rating : null,
    reviews: Array.isArray(item.reviews) ? item.reviews : [],
    specifications: item.specifications || {
      Seller: sellerName,
      ...(sellerCity ? { City: sellerCity } : {}),
      Category: cat?.label || item.category,
      Availability: stock > 0 ? `${stock} in stock` : "Out of stock",
    },
  };
}

export function extractSellers(items) {
  const map = new Map();
  for (const item of items) {
    const id = item.sellerId ?? "local";
    const key = String(id);
    if (!map.has(key)) {
      map.set(key, {
        id,
        name: item.sellerName || "Vyapari Seller",
        location: item.sellerCity || "India",
        rating: 4.8,
        itemCount: 1,
      });
    } else {
      map.get(key).itemCount += 1;
    }
  }
  return Array.from(map.values());
}

export async function fetchPublicCatalog() {
  if (!REAL) {
    const [items, profile] = await Promise.all([
      demo.getItems(),
      demo.getProfile().catch(() => null),
    ]);
    const shopName = profile?.shopName || "Green Basket Traders";
    const city = profile?.pickup?.city || "Kolkata";
    return (items || [])
      .filter((i) => i.active !== false)
      .map((i) =>
        normalizeProduct({
          ...i,
          sellerId: "local",
          sellerName: shopName,
          sellerCity: city,
        }),
      );
  }

  let res;
  try {
    res = await fetch("/api/items", { credentials: "include" });
  } catch {
    throw new Error("Could not reach the server to load products.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data && (data.message || data.error)) || `Request failed (${res.status})`);
  }
  return Array.isArray(data) ? data.map(normalizeProduct) : [];
}

export function notifyCatalogChanged() {
  try {
    window.dispatchEvent(new Event(EVENT_NAME));
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "updated", at: Date.now() });
      ch.close();
    }
  } catch {
    /* ignore */
  }
}

export function subscribeCatalogChanges(onChange) {
  const handle = () => onChange();
  const onVisible = () => {
    if (document.visibilityState === "visible") onChange();
  };
  const onStorage = (e) => {
    if (e.key === "vyapari_mock_v3") onChange();
  };

  window.addEventListener(EVENT_NAME, handle);
  window.addEventListener("focus", handle);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisible);

  let ch = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = handle;
    }
  } catch {
    ch = null;
  }

  return () => {
    window.removeEventListener(EVENT_NAME, handle);
    window.removeEventListener("focus", handle);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
    ch?.close();
  };
}
