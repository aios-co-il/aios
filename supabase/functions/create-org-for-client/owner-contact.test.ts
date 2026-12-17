import { assertEquals } from "jsr:@std/assert";
import { resolveOwnerEmail } from "./owner-contact.ts";

Deno.test("resolveOwnerEmail prefers clients.email when set", () => {
  assertEquals(
    resolveOwnerEmail(
      { email: "client@acme.com", contact_email: "legacy@acme.com" },
      { email: "primary@acme.com" },
    ),
    "client@acme.com",
  );
});

Deno.test(
  "resolveOwnerEmail falls back to primary contact then contact_email",
  () => {
    assertEquals(
      resolveOwnerEmail(
        { contact_email: "legacy@acme.com" },
        { email: "primary@acme.com" },
      ),
      "primary@acme.com",
    );
    assertEquals(
      resolveOwnerEmail({ contact_email: "legacy@acme.com" }, null),
      "legacy@acme.com",
    );
  },
);
