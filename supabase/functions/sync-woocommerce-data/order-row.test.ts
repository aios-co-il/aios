import {
  assertEquals,
  assertStrictEquals,
  assertThrows,
} from "jsr:@std/assert@1";
import { mapOrderRow } from "./order-row.ts";

const order = {
  id: 501,
  number: "1001",
  status: "completed",
  currency: "ILS",
  total: "120.50",
  subtotal: "100",
  total_tax: "20.50",
  shipping_total: "0.00",
  discount_total: "0.00",
  customer_id: 0,
  billing: { email: "a@b.co", first_name: "Dana", phone: "050" },
  line_items: [{ id: 1 }],
  date_created: "2026-10-01T10:00:00",
  meta_data: [
    { key: "_wc_order_attribution_utm_source", value: "facebook" },
    { key: 7, value: "ignored" },
  ],
};

Deno.test("mapOrderRow maps the order columns", () => {
  const row = mapOrderRow("t1", "s1", order);

  assertStrictEquals(row.tenant_id, "t1");
  assertStrictEquals(row.site_id, "s1");
  assertStrictEquals(row.woo_order_id, 501);
  assertStrictEquals(row.order_number, "1001");
  assertStrictEquals(row.total, 120.5);
  assertStrictEquals(row.total_tax, 20.5);
  assertStrictEquals(row.discount_total, 0);
  assertStrictEquals(row.customer_id, null);
  assertStrictEquals(row.customer_email, "a@b.co");
  assertStrictEquals(row.customer_last_name, null);
  assertEquals(row.shipping, {});
  assertEquals(row.line_items, [{ id: 1 }]);
  assertStrictEquals(row.date_paid, null);
  assertStrictEquals(row.attribution?.utm_source, "facebook");
});

Deno.test("mapOrderRow falls back to the id and empty values", () => {
  const row = mapOrderRow("t1", "s1", { id: 9 });

  assertStrictEquals(row.order_number, "9");
  assertStrictEquals(row.total, 0);
  assertEquals(row.billing, {});
  assertEquals(row.line_items, []);
  assertStrictEquals(row.attribution, null);
});

Deno.test(
  "malformed order scalar fields are rejected before a database write",
  () => {
    assertThrows(() => mapOrderRow("t", "s", { id: { bad: true } }));
    assertThrows(() => mapOrderRow("t", "s", { id: 1, status: { bad: true } }));
  },
);

Deno.test(
  "null WooCommerce addresses retain the empty address fallback",
  () => {
    const row = mapOrderRow("t", "s", { id: 1, billing: null, shipping: null });

    assertEquals(row.billing, {});
    assertEquals(row.shipping, {});
    assertEquals(row.customer_email, null);
  },
);

Deno.test(
  "null order amounts and items retain zero and empty fallbacks",
  () => {
    const row = mapOrderRow("t", "s", {
      id: 1,
      total: null,
      line_items: null,
      meta_data: null,
    });

    assertEquals(row.total, 0);
    assertEquals(row.line_items, []);
    assertEquals(row.attribution, null);
  },
);

Deno.test(
  "consumed billing fields accept nulls and reject malformed text",
  () => {
    for (const field of ["email", "first_name", "last_name", "phone"]) {
      assertThrows(() =>
        mapOrderRow("tenant", "site", { id: 1, billing: { [field]: 7 } }),
      );
    }

    const billing = {
      email: null,
      first_name: null,
      last_name: null,
      phone: null,
      extension: { retained: true },
    };
    const row = mapOrderRow("tenant", "site", { id: 1, billing });

    assertEquals(
      [
        row.customer_email,
        row.customer_first_name,
        row.customer_last_name,
        row.customer_phone,
      ],
      [null, null, null, null],
    );
    assertStrictEquals(row.billing, billing);
  },
);

Deno.test(
  "empty billing arrays retain raw billing and null consumed text",
  () => {
    const billing: [] = [];
    const row = mapOrderRow("tenant", "site", { id: 1, billing });

    assertStrictEquals(row.billing, billing);
    assertEquals(
      [
        row.customer_email,
        row.customer_first_name,
        row.customer_last_name,
        row.customer_phone,
      ],
      [null, null, null, null],
    );
    assertThrows(() =>
      mapOrderRow("tenant", "site", { id: 1, billing: ["bad"] }),
    );
    assertThrows(() =>
      mapOrderRow("tenant", "site", { id: 1, billing: "bad" }),
    );
  },
);
