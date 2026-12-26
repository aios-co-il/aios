import {
  assertEquals,
  assertStrictEquals,
  assertThrows,
} from "jsr:@std/assert@1";
import { mapOrderRow } from "./order-row.ts";
import { mapProductRow } from "./product-row.ts";
import { mapCustomerRow } from "./customer-row.ts";

Deno.test(
  "WooCommerce validates product and customer database scalar fields",
  () => {
    assertEquals(
      mapProductRow("tenant", "site", {
        id: 1,
        name: "Shoes",
        price: "19.5",
        categories: [{ id: 2 }],
      }).price,
      19.5,
    );
    assertEquals(
      mapCustomerRow("tenant", "site", {
        id: 1,
        email: "a@example.com",
        total_spent: "12",
      }).total_spent,
      12,
    );

    assertThrows(() =>
      mapProductRow("tenant", "site", { id: 1, price: { value: 19 } }),
    );
    assertThrows(() =>
      mapCustomerRow("tenant", "site", {
        id: 1,
        email: { value: "a@example.com" },
      }),
    );
    assertThrows(() => mapProductRow("tenant", "site", { id: "bad" }));
  },
);

Deno.test(
  "null WooCommerce totals and collections retain their prior fallbacks",
  () => {
    const product = mapProductRow("t", "s", {
      id: 1,
      price: null,
      total_sales: null,
      categories: null,
      images: null,
    });
    const customer = mapCustomerRow("t", "s", {
      id: 2,
      orders_count: null,
      total_spent: null,
    });

    assertEquals(product.price, null);
    assertEquals(product.total_sales, 0);
    assertEquals(product.categories, []);
    assertEquals(product.images, []);
    assertEquals(customer.orders_count, 0);
    assertEquals(customer.total_spent, 0);
  },
);

Deno.test("opaque provider fields keep their original JSON values", () => {
  const billing = {
    email: "buyer@example.com",
    extension: { nested: [1, null] },
  };
  const shipping = { custom: [false, { reference: "original" }] };
  const items = [{ provider_extension: { untouched: true } }];
  const categories = [{ id: 1, provider_extension: ["kept"] }];
  const images = [{ src: "image", provider_extension: { retained: true } }];

  const order = mapOrderRow("tenant", "site", {
    id: 1,
    billing,
    shipping,
    line_items: items,
  });
  const customer = mapCustomerRow("tenant", "site", {
    id: 1,
    billing,
    shipping,
  });
  const product = mapProductRow("tenant", "site", {
    id: 1,
    categories,
    images,
  });

  assertStrictEquals(order.billing, billing);
  assertStrictEquals(order.shipping, shipping);
  assertStrictEquals(order.line_items, items);
  assertStrictEquals(customer.billing, billing);
  assertStrictEquals(customer.shipping, shipping);
  assertStrictEquals(product.categories, categories);
  assertStrictEquals(product.images, images);
  assertEquals(order.customer_email, "buyer@example.com");
});

Deno.test("amounts reject nonnumeric and nonfinite nonempty text", () => {
  for (const value of ["bad", "NaN", "Infinity", "-Infinity", "1e999"]) {
    assertThrows(() =>
      mapOrderRow("tenant", "site", { id: 1, discount_total: value }),
    );
    assertThrows(() =>
      mapProductRow("tenant", "site", { id: 1, price: value }),
    );
    assertThrows(() =>
      mapCustomerRow("tenant", "site", { id: 1, total_spent: value }),
    );
  }
});

Deno.test("amounts retain empty defaults and numeric-prefix parsing", () => {
  for (const value of [null, undefined, "", "   "]) {
    assertEquals(
      mapOrderRow("tenant", "site", { id: 1, total: value }).total,
      0,
    );
    assertEquals(
      mapProductRow("tenant", "site", { id: 1, price: value }).price,
      null,
    );
    assertEquals(
      mapCustomerRow("tenant", "site", { id: 1, total_spent: value })
        .total_spent,
      0,
    );
  }

  assertEquals(
    mapOrderRow("tenant", "site", { id: 1, total: "12.5USD" }).total,
    12.5,
  );
  assertEquals(
    mapProductRow("tenant", "site", { id: 1, price: "12.5USD" }).price,
    12.5,
  );
  assertEquals(
    mapCustomerRow("tenant", "site", { id: 1, total_spent: "12.5USD" })
      .total_spent,
    12.5,
  );
});
