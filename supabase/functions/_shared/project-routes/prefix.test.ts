import { assertEquals } from "jsr:@std/assert@1";
import { projectHeader, quotedRoute } from "./prefix.ts";

const ROUTES = [
  { label: "שיווק", emoji: "📣" },
  { label: "PA", emoji: null },
];

Deno.test("projectHeader", async (t) => {
  await t.step("opens with the route's symbol and bold label", () => {
    assertEquals(projectHeader("שיווק", "📣"), "📣 *שיווק*");
  });
  await t.step(
    "shows the bold label alone for a route without a symbol",
    () => {
      assertEquals(projectHeader("PA", null), "*PA*");
      assertEquals(projectHeader("PA", " "), "*PA*");
    },
  );
});

Deno.test("quotedRoute", async (t) => {
  await t.step("finds the project whose answer is quoted", () => {
    assertEquals(
      quotedRoute("📣 *שיווק*\nהקמפיין עלה", ROUTES)?.label,
      "שיווק",
    );
    assertEquals(quotedRoute("*PA*\nמחר פנוי", ROUTES)?.label, "PA");
  });
  await t.step("takes the older [label] opening too", () => {
    assertEquals(quotedRoute("[PA] מחר פנוי", ROUTES)?.label, "PA");
  });
  await t.step("finds none for Carmen's own message or no quote", () => {
    assertEquals(quotedRoute("שיווק: מה המצב?", ROUTES), null);
    assertEquals(quotedRoute("📣 שיווק", ROUTES), null);
    assertEquals(quotedRoute(null, ROUTES), null);
  });
});
