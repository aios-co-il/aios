import { expect, test } from "vitest";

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
  expect(orders).toHaveLength(1);
  expect(sumShopifyRevenue(orders)).toBe(120);
});
