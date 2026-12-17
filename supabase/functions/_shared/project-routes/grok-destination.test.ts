import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { DEFAULT_GROK_HMAC_HEADER } from "../agent-channel/grok-webhook.ts";
import { grokAuthOf, isAllowedGrokWebhookUrl } from "./grok-destination.ts";

const PLACEHOLDER_URL =
  "https://api2.cursor.sh/automations/webhook/00000000-0000-4000-8000-000000000001";

Deno.test("isAllowedGrokWebhookUrl accepts api2 https webhooks only", () => {
  assert(isAllowedGrokWebhookUrl(PLACEHOLDER_URL));
  assert(
    !isAllowedGrokWebhookUrl("http://api2.cursor.sh/automations/webhook/x"),
  );
  assert(!isAllowedGrokWebhookUrl("https://evil.example/hook"));
  assert(!isAllowedGrokWebhookUrl("https://api2.cursor.sh.evil.example/hook"));
});

Deno.test("grokAuthOf builds bearer and hmac auth", () => {
  assertEquals(
    grokAuthOf(
      {
        grok_webhook_url: PLACEHOLDER_URL,
        grok_webhook_auth: "bearer",
        grok_webhook_signature_header: null,
      },
      "sec",
    ),
    { mode: "bearer", secret: "sec", signatureHeader: null },
  );
  const hmac = grokAuthOf(
    {
      grok_webhook_url: PLACEHOLDER_URL,
      grok_webhook_auth: "hmac",
      grok_webhook_signature_header: null,
    },
    "sec",
  );
  assertEquals(hmac?.mode, "hmac");
  assertEquals(hmac?.signatureHeader, DEFAULT_GROK_HMAC_HEADER);
  assertStrictEquals(
    grokAuthOf(
      {
        grok_webhook_url: PLACEHOLDER_URL,
        grok_webhook_auth: null,
        grok_webhook_signature_header: null,
      },
      "sec",
    ),
    null,
  );
});
