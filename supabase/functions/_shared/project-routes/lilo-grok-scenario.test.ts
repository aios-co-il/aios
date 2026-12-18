/**
 * Regression for prod 2026-12-17 09:49 UTC: "לילו" on owner's WhatsApp must route to
 * the לילו project (grok engine) without an interim "נשלח ל-Grok" line and with a
 * Hebrew-first reply label.
 */
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { whatsAppReplyText } from "../agent-channel/whatsapp-direct-logic.ts";
import { parseProjectTrigger } from "./match.ts";
import { engineLine } from "./engine.ts";
import { hebrewWhatsAppRouteLabel } from "../whatsapp-channel/direct-route-label.ts";

const LILO = {
  id: "route-lilo",
  tenant_id: "tenant",
  owner_user_id: "david",
  trigger_word: "לילו",
  aliases: [] as Array<string>,
  label: "לילו",
  description: null,
  cloud_session_id: "session_lilo",
  allowed_phones: ["0521234567"],
  emoji: "🐙",
  is_default: true,
  engine: "grok",
  grok_webhook_url: null,
  grok_webhook_auth: null,
  grok_webhook_signature_header: null,
};

Deno.test("לילו alone names the default route", () => {
  const routed = parseProjectTrigger("לילו", [LILO]);
  assert(routed);
  assertEquals(routed.route.label, "לילו");
  assertEquals(routed.content, "לילו");
});

Deno.test("לילו grok reply is Hebrew-first without grok slug", () => {
  const text = whatsAppReplyText("grok", "כן, דוד, לילו כאן 🙂", "לילו");
  assertEquals(text.startsWith("לילו:"), true);
  assertEquals(text.includes("grok:"), false);
  assertEquals(text.includes("🤖"), false);
});

Deno.test("grok engine lines stay Hebrew-first without Latin slugs", () => {
  assertStrictEquals(
    hebrewWhatsAppRouteLabel("grok", "Grok Bot Direct"),
    "גרוק",
  );
  assert(engineLine("grok", false).includes("גרוק"));
  assert(!engineLine("grok", false).includes("Grok"));
});
