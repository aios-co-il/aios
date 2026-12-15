import { assertStrictEquals } from "jsr:@std/assert@1";
import { grokFallbackOn, grokLine, grokTakesOver } from "./grok-fallback.ts";

const message = {
  tenantId: "t1",
  integrationId: "i1",
  connectionUserId: "u1",
  senderPhone: "972500000000",
};
const route = { label: "CTO" };

Deno.test("the fallback is on unless the kill switch says off", () => {
  assertStrictEquals(grokFallbackOn({}), true);
  assertStrictEquals(grokFallbackOn({ WA_GROK_FALLBACK: "on" }), true);
  assertStrictEquals(grokFallbackOn({ WA_GROK_FALLBACK: " OFF " }), false);
});

Deno.test("a message the project took never goes to Grok", async () => {
  for (const status of ["sent", "unconfirmed", "parked"] as const) {
    assertStrictEquals(
      await grokTakesOver(message, route, "מה קורה", { status, reply: "x" }),
      null,
    );
  }
});

Deno.test("the chat is told the project is away and Grok has it", () => {
  const line = grokLine("CTO", "נשלח ל-Grok ✅ התשובה תגיע לכאן.");
  assertStrictEquals(line.startsWith("⚠️ CTO לא זמין כרגע"), true);
  assertStrictEquals(line.includes("Grok"), true);
});
