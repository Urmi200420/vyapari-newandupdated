import test from "node:test";
import assert from "node:assert/strict";
import { customerStatus, applyServerOrders } from "../src/api/orders.js";

const part = (status, sellerName = "Shop") => ({ status, sellerName, rejectReason: "" });

test("customer status follows the slowest seller that is still going", () => {
  assert.equal(customerStatus([part("PENDING")]), "Order Placed");
  assert.equal(customerStatus([part("PACKED"), part("READY_FOR_PICKUP")]), "Processing");
  assert.equal(customerStatus([part("DELIVERED"), part("OUT_FOR_DELIVERY")]), "Out for Delivery");
  assert.equal(customerStatus([part("REJECTED"), part("PACKED")]), "Processing");
  assert.equal(customerStatus([part("REJECTED")]), "Cancelled");
});

test("seller progress is copied onto the matching saved order only", () => {
  const state = {
    orders: [
      { id: "VYP-AAAA1111", serverRef: "VYP-AAAA1111", status: "Order Placed" },
      { id: "VYP-DEMO-1000", status: "Delivered", demo: true },
    ],
  };
  const server = [{ ref: "VYP-AAAA1111", parts: [part("PACKED", "Green Basket")] }];
  const next = applyServerOrders(state, server);
  assert.equal(next.orders[0].status, "Processing");
  assert.equal(next.orders[0].sellers[0].name, "Green Basket");
  assert.equal(next.orders[1], state.orders[1]);
  // nothing new: same object back, so no needless save
  assert.equal(applyServerOrders(next, server), next);
});
