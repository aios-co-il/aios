import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
  LineGatewayRefusedError,
  lineGatewayUrl,
} from "../_shared/wa-gateway/line-gateway-url.ts";
import { manusInbound } from "./inbound-message.ts";
import { webhookLineGateway } from "./line-gateway-inbound.ts";

Deno.test(
  "gatewayOf throws on a disallowed gateway_url (webhook used to 500 here)",
  async () => {
    await assertRejects(
      async () => {
        lineGatewayUrl({ gateway_url: "https://evil.example.com" });
      },
      LineGatewayRefusedError,
      "line_gateway_refused",
    );
  },
);

Deno.test("webhookLineGateway refuses without throwing", () => {
  const resolved = webhookLineGateway(
    { gateway_url: "https://evil.example.com" },
    "11111111-1111-4111-8111-111111111111",
  );
  assertEquals(resolved.gateway, null);
  assertEquals(resolved.refused, {
    error: "line_gateway_refused",
    reason: "host_not_allowed",
    host: "evil.example.com",
    integrationId: "11111111-1111-4111-8111-111111111111",
  });
});

Deno.test(
  "manusInbound skips gateway reactions when the line gateway is refused",
  async () => {
    let fetches = 0;
    const inbound = manusInbound(
      {
        instanceId: "inst-1",
        messageId: "msg-1",
        chatId: "972501234567@c.us",
      },
      "line-key",
      (() => {
        fetches++;
        return Promise.resolve(new Response("{}"));
      }) as typeof fetch,
      null,
    );
    const reacted = inbound.react ? await inbound.react("👀") : false;
    assertEquals(reacted, false);
    assertEquals(fetches, 0);
  },
);
