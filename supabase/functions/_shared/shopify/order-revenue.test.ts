import { assertEquals } from "jsr:@std/assert";
import {
  filterShopifyOrdersForRevenue,
  isShopifyOrderInRevenueRange,
  shopifyOrderRevenueTimestamp,
  sumShopifyRevenue,
} from "./order-revenue.ts";

Deno.test("shopify revenue date prefers date_paid over date_created", () => {
  assertEquals(
    shopifyOrderRevenueTimestamp({
      date_created: "2026-08-10T10:00:00Z",
      date_paid: "2026-08-25T12:00:00Z",
    }),
    "2026-08-25T12:00:00Z",
  );
});

Deno.test("paid-last-week order counts even if created earlier", () => {
  const range = {
    start: "2026-08-24T00:00:00.000Z",
    end: "2026-08-30T23:59:59.999Z",
  };
  const order = {
    id: "1",
    financial_status: "paid",
    total: 500,
    date_created: "2026-08-05T10:00:00Z",
    date_paid: "2026-08-26T08:00:00Z",
  };
  assertEquals(isShopifyOrderInRevenueRange(order, range), true);
  assertEquals(
    sumShopifyRevenue(filterShopifyOrdersForRevenue([order], range)),
    500,
  );
});

Deno.test(
  "created-last-week but paid later is excluded from last-week revenue",
  () => {
    const range = {
      start: "2026-08-24T00:00:00.000Z",
      end: "2026-08-30T23:59:59.999Z",
    };
    const order = {
      id: "2",
      financial_status: "paid",
      total: 300,
      date_created: "2026-08-25T10:00:00Z",
      date_paid: "2026-09-01T08:00:00Z",
    };
    assertEquals(isShopifyOrderInRevenueRange(order, range), false);
    assertEquals(
      sumShopifyRevenue(filterShopifyOrdersForRevenue([order], range)),
      0,
    );
  },
);
