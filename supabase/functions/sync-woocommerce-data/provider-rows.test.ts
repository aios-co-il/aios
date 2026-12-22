import { assertEquals, assertThrows } from "jsr:@std/assert@1";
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
