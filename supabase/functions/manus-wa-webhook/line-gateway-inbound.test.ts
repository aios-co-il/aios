import { assert, assertEquals } from "jsr:@std/assert@1";
import { MANUS_GATEWAY_URL } from "../_shared/wa-gateway/line-gateway-url.ts";
import { manusInbound } from "./inbound-message.ts";
import { inboundLineGateway } from "./line-gateway-inbound.ts";

const LINE = "11111111-1111-4111-8111-111111111111";

Deno.test(
  "inboundLineGateway returns null for a refused gateway_url, without throwing",
  () => {
    assertEquals(
      inboundLineGateway({ gateway_url: "https://evil.example.com" }, LINE),
      null,
    );
    assertEquals(inboundLineGateway({ gateway_url: "not a url" }, LINE), null);
  },
);

Deno.test("inboundLineGateway returns the line's allowed gateway", () => {
  assertEquals(inboundLineGateway({}, LINE), MANUS_GATEWAY_URL);
  assertEquals(
    inboundLineGateway(
      { gateway_url: "https://wa-gateway-eta.vercel.app/" },
      LINE,
    ),
    "https://wa-gateway-eta.vercel.app",
  );
});

Deno.test(
  "the webhook resolves the line gateway only through inboundLineGateway",
  () => {
    const source = Deno.readTextFileSync(
      new URL("./index.ts", import.meta.url),
    );
    assert(source.includes("inboundLineGateway(settings, integ.id)"));
    assert(!/\blineGatewayUrl\b|\bgatewayOf\b|\blineRoute\b/.test(source));
  },
);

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
    assertEquals(await inbound.react("👀"), false);
    assertEquals(fetches, 0);
  },
);
