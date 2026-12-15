import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCurrency } from "./format.ts";

test("rupees show whole with lakh grouping", () => {
  assert.equal(formatCurrency(486200), "₹4,86,200");
});

test("dollars keep cents when there are any", () => {
  assert.equal(formatCurrency(1200, "USD"), "$1,200");
  assert.equal(formatCurrency(12.5, "USD"), "$12.50");
});
