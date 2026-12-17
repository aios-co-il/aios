import { assertEquals, assertThrows } from "jsr:@std/assert";
import { adminApiBase, normalizeShopDomain } from "./domain.ts";

Deno.test("normalizeShopDomain adds myshopify.com suffix", () => {
  assertEquals(normalizeShopDomain("My-Store"), "my-store.myshopify.com");
});

Deno.test("normalizeShopDomain strips protocol and path", () => {
  assertEquals(
    normalizeShopDomain("https://ACME.myshopify.com/admin"),
    "acme.myshopify.com",
  );
});

Deno.test("normalizeShopDomain rejects empty", () => {
  assertThrows(() => normalizeShopDomain("   "), Error);
});

Deno.test("adminApiBase uses normalized host and API version", () => {
  assertEquals(
    adminApiBase("shop.example.com"),
    "https://shop.example.com.myshopify.com/admin/api/2025-01",
  );
});
