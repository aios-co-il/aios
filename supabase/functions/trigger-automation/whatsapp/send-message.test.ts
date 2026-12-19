import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { sendWaMessage } from "./send-message.ts";

Deno.test(
  "sendWaMessage refuses a disallowed gateway before the duplicate claim, naming the line",
  async () => {
    let claims = 0;
    const supabase = {
      from: () => {
        claims++;
        throw new Error("duplicate claim should not run");
      },
    };
    const error = await assertRejects(
      () =>
        sendWaMessage({
          providerType: "manus_wa",
          idInstance: "inst-1",
          apiTokenInstance: "key-1",
          chatId: "972501234567@c.us",
          message: "hi",
          config: {},
          data: {},
          supabase,
          tenantId: "tenant-1",
          gatewaySettings: { gateway_url: "https://evil.example.com" },
          integrationId: "line-1",
        }),
      Error,
      "line_gateway_refused",
    );
    assertStringIncludes(error.message, '"integrationId":"line-1"');
    assertEquals(claims, 0);
  },
);

Deno.test(
  "sendWaMessage sends Manus text through the line's gateway",
  async () => {
    let sentUrl = "";
    const original = globalThis.fetch;
    globalThis.fetch = ((url: string) => {
      sentUrl = url;
      return Promise.resolve(new Response(JSON.stringify({ success: true })));
    }) as typeof fetch;
    try {
      await sendWaMessage({
        providerType: "manus_wa",
        idInstance: "inst-1",
        apiTokenInstance: "key-1",
        chatId: "972501234567@c.us",
        message: "hi",
        config: {},
        data: {},
        gatewaySettings: {},
        integrationId: "line-1",
      });
      assertEquals(sentUrl.includes("/instances/inst-1/send/text"), true);
    } finally {
      globalThis.fetch = original;
    }
  },
);
