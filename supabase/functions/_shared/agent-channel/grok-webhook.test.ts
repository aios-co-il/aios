import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  DEFAULT_GROK_HMAC_HEADER,
  fireGrokBotWebhook,
  grokWebhookHmacSignature,
} from "./grok-webhook.ts";

const PLACEHOLDER_URL =
  "https://api2.cursor.sh/automations/webhook/00000000-0000-4000-8000-000000000001";

Deno.test("grokWebhookHmacSignature prefixes sha256=", async () => {
  const sig = await grokWebhookHmacSignature("test-secret", '{"task":"hi"}');
  assert(sig.startsWith("sha256="));
  assertEquals(sig.length, "sha256=".length + 64);
});

Deno.test("fireGrokBotWebhook sends Bearer by default", async () => {
  const calls: Array<{ headers: Headers; body: string }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    calls.push({
      headers: new Headers(init?.headers),
      body: String(init?.body ?? ""),
    });
    return Promise.resolve(new Response('{"id":"run-1"}', { status: 200 }));
  };
  try {
    await fireGrokBotWebhook({
      url: PLACEHOLDER_URL,
      key: "bearer-token",
      task: "hello",
      context: "ctx",
    });
    assertEquals(calls.length, 1);
    assertEquals(calls[0].headers.get("Authorization"), "Bearer bearer-token");
    assertEquals(JSON.parse(calls[0].body).task, "hello");
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test("fireGrokBotWebhook sends HMAC on configured header", async () => {
  const calls: Array<{ headers: Headers; body: string }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (_input, init) => {
    calls.push({
      headers: new Headers(init?.headers),
      body: String(init?.body ?? ""),
    });
    return Promise.resolve(new Response("{}", { status: 200 }));
  };
  try {
    await fireGrokBotWebhook({
      url: PLACEHOLDER_URL,
      auth: { mode: "hmac", secret: "hmac-key" },
      task: "t",
      context: "c",
    });
    const header = calls[0].headers.get(DEFAULT_GROK_HMAC_HEADER);
    assert(header?.startsWith("sha256="));
    const expected = await grokWebhookHmacSignature("hmac-key", calls[0].body);
    assertEquals(header, expected);
    assertEquals(calls[0].headers.get("Authorization"), null);
  } finally {
    globalThis.fetch = original;
  }
});
