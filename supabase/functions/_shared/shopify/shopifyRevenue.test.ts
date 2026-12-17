import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  filterShopifyOrdersForRevenue,
  isShopifyRevenueStatus,
  sumShopifyRevenue,
} from "./shopifyRevenue.ts";

Deno.test("shopify revenue statuses", () => {
  assertEquals(isShopifyRevenueStatus({ financial_status: "paid" }), true);
  assertEquals(isShopifyRevenueStatus({ financial_status: "voided" }), false);
});

Deno.test("shopify revenue range filter", () => {
  const orders = filterShopifyOrdersForRevenue(
    [
      {
        financial_status: "paid",
        total: 80,
        date_paid: "2026-03-01T10:00:00Z",
      },
      {
        financial_status: "paid",
        total: 20,
        date_paid: "2026-04-01T10:00:00Z",
      },
    ],
    { start: "2026-03-01T00:00:00Z", end: "2026-03-31T23:59:59Z" },
  );
  assertEquals(orders.length, 1);
  assertEquals(sumShopifyRevenue(orders), 80);
});
