import test from "node:test";
import assert from "node:assert/strict";
import { filterProducts } from "../src/customer/filters.js";
import { freshState, addItem, cartLines, placeOrder } from "../src/customer/store.js";

// Test normalize/extract logic and synced catalog store/filter flows without import.meta.env dependency issues
const syncedCatalog = [
  {
    id: 101,
    name: "Fresh Mangoes 1kg",
    description: "Alphonso mangoes",
    category: "veggies",
    mrp: 350,
    price: 299,
    stock: 12,
    active: true,
    imageUrl: "/api/images/mango.jpg",
    image: "/api/images/mango.jpg",
    sellerId: 7,
    sellerName: "Green Basket",
    sellerCity: "Kolkata",
    rating: null,
    reviews: [],
  },
  {
    id: 102,
    name: "Wireless Mouse",
    description: "Ergonomic mouse",
    category: "electronics",
    mrp: 999,
    price: 699,
    stock: 0,
    active: true,
    imageUrl: "",
    image: "/vibes/gadgets.jpg",
    sellerId: 9,
    sellerName: "Tech Hub",
    sellerCity: "Bengaluru",
    rating: null,
    reviews: [],
  },
];

test("filterProducts supports filtering synced seller items by sellerId and sellerName", () => {
  const bySellerId = filterProducts(syncedCatalog, { seller: "7" });
  assert.equal(bySellerId.valid, true);
  assert.deepEqual(bySellerId.list.map((p) => p.id), [101]);

  const bySellerName = filterProducts(syncedCatalog, { query: "tech hub" });
  assert.equal(bySellerName.valid, true);
  assert.deepEqual(bySellerName.list.map((p) => p.id), [102]);
});

test("customer cart and checkout work with dynamically synced seller catalog items", () => {
  let state = freshState();
  state = addItem(state, 101, 2, syncedCatalog);
  const lines = cartLines(state.cart, syncedCatalog);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].name, "Fresh Mangoes 1kg");
  assert.equal(lines[0].sellerName, "Green Basket");
  assert.equal(lines[0].imageUrl, "/api/images/mango.jpg");

  assert.throws(() => addItem(state, 102, 1, syncedCatalog), /available stock/);

  const orderResult = placeOrder(state, state.addresses[0].id, syncedCatalog);
  assert.equal(orderResult.state.cart.length, 0);
  assert.equal(orderResult.order.items[0].id, 101);
  assert.equal(orderResult.order.items[0].quantity, 2);
});
