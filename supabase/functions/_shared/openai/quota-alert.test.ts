import { assertEquals } from "jsr:@std/assert@1";

import {
  isOpenAIQuotaError,
  notifyOpenAIQuotaOut,
  OPENAI_QUOTA_OUT_WHATSAPP,
} from "./quota-alert.ts";

Deno.test("isOpenAIQuotaError", async (t) => {
  await t.step("reads insufficient_quota, not a plain rate limit", () => {
    assertEquals(
      isOpenAIQuotaError(429, '{"error":{"code":"insufficient_quota"}}'),
      true,
    );
    assertEquals(
      isOpenAIQuotaError(429, '{"error":{"code":"rate_limit_exceeded"}}'),
      false,
    );
    assertEquals(isOpenAIQuotaError(401, "insufficient_quota"), false);
  });
});

Deno.test("notifyOpenAIQuotaOut", async (t) => {
  /** Runs the alert against a fake REST API with `recent` alert rows. */
  async function run(recent: Array<unknown>) {
    const calls: Array<{ url: string; body: unknown }> = [];
    /** Records each call and answers like PostgREST. */
    function fetchImpl(url: string, init?: RequestInit) {
      calls.push({
        url,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
      });
      if (url.includes("/integration_alerts_log?")) {
        return Promise.resolve(Response.json(recent));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    const sent = await notifyOpenAIQuotaOut({
      supabaseUrl: "https://db.test",
      serviceRoleKey: "service-test",
      reason: "test",
      fetchImpl,
    });
    return { sent, calls };
  }

  await t.step("logs quota_out and WhatsApps David", async () => {
    const { sent, calls } = await run([]);

    assertEquals(sent, true);
    assertEquals(
      calls.find((c) => c.url.endsWith("/rpc/claude_notify_david"))?.body,
      { p_message: OPENAI_QUOTA_OUT_WHATSAPP },
    );
  });

  await t.step("stays quiet when an alert fired within 6 hours", async () => {
    const { sent, calls } = await run([{ id: "a" }]);

    assertEquals(sent, false);
    assertEquals(calls.length, 1);
  });
});
