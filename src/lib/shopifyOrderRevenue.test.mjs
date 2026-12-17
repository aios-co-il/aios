import test from "node:test";
import assert from "node:assert/strict";
import {
  filterShopifyOrdersForRevenue,
  sumShopifyRevenue,
} from "./shopifyOrderRevenue.ts";

test("shopify revenue filter", () => {
  const orders = filterShopifyOrdersForRevenue(
    [
      {
        financial_status: "paid",
        total: 120,
        date_paid: "2026-02-01T12:00:00Z",
      },
      { financial_status: "refunded", total: 50, date_created: "2026-02-01" },
    ],
    { start: "2026-02-01T00:00:00Z", end: "2026-02-02T00:00:00Z" },
  );
  assert.equal(orders.length, 1);
  assert.equal(sumShopifyRevenue(orders), 120);
});
