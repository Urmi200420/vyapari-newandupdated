import test from "node:test";
import assert from "node:assert/strict";
import { unpackMessage } from "../src/api/tickets.js";

test("order number and urgent flag are split off the ticket message", () => {
  assert.deepEqual(unpackMessage("Order: VYP-AB12CD34\n[URGENT]\n\nParcel is damaged"), {
    orderId: "VYP-AB12CD34",
    priority: "URGENT",
    message: "Parcel is damaged",
  });
  assert.deepEqual(unpackMessage("Order: X1\n\nLate delivery"), { orderId: "X1", priority: "NORMAL", message: "Late delivery" });
  assert.deepEqual(unpackMessage("Just a plain message"), { orderId: "", priority: "NORMAL", message: "Just a plain message" });
});
