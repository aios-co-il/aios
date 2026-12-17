import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  filterShopifyOrdersForRevenue,
  isShopifyRevenueStatus,
  sumShopifyRevenue,
} from "./shopifyOrderRevenue.ts";

describe("shopifyOrderRevenue", () => {
  it("counts paid financial_status only", () => {
    assert.equal(isShopifyRevenueStatus({ financial_status: "paid" }), true);
    assert.equal(
      isShopifyRevenueStatus({ financial_status: "pending" }),
      false,
    );
  });

  it("filters by revenue date range", () => {
    const orders = filterShopifyOrdersForRevenue(
      [
        {
          financial_status: "paid",
          total: 100,
          date_paid: "2026-01-10T12:00:00Z",
        },
        {
          financial_status: "paid",
          total: 50,
          date_paid: "2026-02-10T12:00:00Z",
        },
      ],
      {
        start: "2026-01-01T00:00:00Z",
        end: "2026-01-31T23:59:59Z",
      },
    );
    assert.equal(orders.length, 1);
    assert.equal(sumShopifyRevenue(orders), 100);
  });
});
