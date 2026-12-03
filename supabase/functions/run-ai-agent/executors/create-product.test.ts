import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { z } from "npm:zod@3.25.76";
import { businessRecordRoutes } from "../tool-execution/routes/business-record.ts";
import { executeTool } from "../tool-execution/execute.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "product creation rejects invalid prices without inserting",
  async (t) => {
    for (const price of ["not-a-price", "", null, true, {}, []]) {
      await t.step(JSON.stringify(price), async () => {
        const fixture = executorClient([
          { id: "product", name: "Product", price: 0 },
        ]);
        await assertRejects(async () => {
          await businessRecordRoutes.create_product(
            { name: "Product", price },
            fixture.context,
            executeTool,
          );
        }, z.ZodError);
        assertEquals(fixture.calls, []);
      });
    }
  },
);

Deno.test(
  "product creation preserves omitted prices, zero and numeric text",
  async (t) => {
    await t.step("omitted price", async () => {
      const fixture = executorClient([
        { id: "product", name: "Product", price: 0 },
      ]);
      const result = await businessRecordRoutes.create_product(
        { name: "Product" },
        fixture.context,
        executeTool,
      );
      assertEquals(result, {
        product_id: "product",
        name: "Product",
        price: 0,
      });
      assertEquals(fixture.calls.length, 1);
      assertEquals(fixture.calls[0].method, "POST");
      assertEquals(new URL(fixture.calls[0].url).pathname, "/rest/v1/products");
      assertEquals(fixture.calls[0].body, {
        name: "Product",
        description: null,
        active: true,
        tenant_id: "t1",
      });
    });

    for (const { price, expected } of [
      { price: 0, expected: 0 },
      { price: "0", expected: 0 },
      { price: 12.5, expected: 12.5 },
      { price: "12.5", expected: 12.5 },
    ]) {
      await t.step(`${typeof price}: ${price}`, async () => {
        const fixture = executorClient([
          { id: "product", name: "Product", price: expected },
        ]);
        const result = await businessRecordRoutes.create_product(
          { name: "Product", price },
          fixture.context,
          executeTool,
        );
        assertEquals(result, {
          product_id: "product",
          name: "Product",
          price: expected,
        });
        assertEquals(fixture.calls.length, 1);
        assertEquals(fixture.calls[0].method, "POST");
        assertEquals(
          new URL(fixture.calls[0].url).pathname,
          "/rest/v1/products",
        );
        assertEquals(fixture.calls[0].body, {
          name: "Product",
          description: null,
          active: true,
          tenant_id: "t1",
          price: expected,
        });
      });
    }
  },
);
