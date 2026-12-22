import { assertEquals } from "jsr:@std/assert";
import { resolveOwnerEmail } from "./owner-contact.ts";

Deno.test("resolveOwnerEmail prefers clients.email when set", () => {
  assertEquals(
    resolveOwnerEmail(
      { email: "client@acme.com" },
      { email: "primary@acme.com" },
    ),
    "client@acme.com",
  );
});

Deno.test("resolveOwnerEmail falls back to the primary contact", () => {
  assertEquals(
    resolveOwnerEmail({ email: " " }, { email: "primary@acme.com" }),
    "primary@acme.com",
  );
  assertEquals(resolveOwnerEmail({}, null), null);
});
