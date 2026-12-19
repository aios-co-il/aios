import { assertEquals } from "jsr:@std/assert@1";
import { routeHebrewName } from "./direct-route-label.ts";

Deno.test("routeHebrewName", async (t) => {
  await t.step("takes the route's first Hebrew name", () => {
    assertEquals(
      routeHebrewName({ label: "לילו", trigger_word: "לילו", aliases: [] }),
      "לילו",
    );
    assertEquals(
      routeHebrewName({
        label: "CTO",
        trigger_word: "CTO",
        aliases: ["cto bot", " סי טי או "],
      }),
      "סי טי או",
    );
  });

  await t.step("is null for a route with Latin names only", () => {
    assertEquals(
      routeHebrewName({ label: "CTO", trigger_word: "CTO", aliases: null }),
      null,
    );
  });
});
