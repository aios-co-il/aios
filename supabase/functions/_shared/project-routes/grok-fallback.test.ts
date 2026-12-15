import { assertStrictEquals } from "jsr:@std/assert@1";
import { grokFallbackOn, grokLine, grokTakesOver } from "./grok-fallback.ts";

const message = {
  tenantId: "t1",
  integrationId: "i1",
  connectionUserId: "u1",
  senderPhone: "972500000000",
};
const route = { label: "CTO" };

Deno.test("the fallback is off unless WA_GROK_FALLBACK is on", () => {
  assertStrictEquals(grokFallbackOn({}), false);
  assertStrictEquals(grokFallbackOn({ WA_GROK_FALLBACK: "off" }), false);
  assertStrictEquals(grokFallbackOn({ WA_GROK_FALLBACK: " ON " }), true);
});

Deno.test("a message the project took never goes to Grok", async () => {
  for (const status of ["sent", "unconfirmed"] as const) {
    assertStrictEquals(
      await grokTakesOver(message, route, "מה קורה", { status, reply: "x" }),
      null,
    );
  }
});

Deno.test("the chat keeps the project's line and learns Grok has it", () => {
  const line = grokLine("⏳ CTO לא קיבל עדיין", "נשלח ל-Grok ✅");
  assertStrictEquals(line.startsWith("⏳ CTO לא קיבל עדיין\n"), true);
  assertStrictEquals(line.includes("Grok"), true);
  assertStrictEquals(line.includes("התמונה"), false);
  assertStrictEquals(
    grokLine("x", "y", true).endsWith("התמונה לא הועברה ל-Grok, רק הטקסט."),
    true,
  );
});

Deno.test("with the switch off, nothing goes to Grok", async () => {
  Deno.env.delete("WA_GROK_FALLBACK");
  for (const status of ["failed", "parked"] as const) {
    assertStrictEquals(
      await grokTakesOver(message, route, "מה קורה", { status, reply: "x" }),
      null,
    );
  }
});
