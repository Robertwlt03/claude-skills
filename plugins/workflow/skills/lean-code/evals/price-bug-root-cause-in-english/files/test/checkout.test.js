import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutTotal } from "../src/checkout.js";

test("total of whole euros", () => {
  assert.equal(checkoutTotal([{ priceCents: 500, quantity: 2 }]), "Total: €10");
});
