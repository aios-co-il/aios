import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  allowedGatewayHosts,
  defaultManusGatewayUrl,
  MANUS_GATEWAY_URL,
} from "./gateway-env.ts";

Deno.test("defaultManusGatewayUrl honors MANUS_GATEWAY_URL", () => {
  const custom = "https://custom-manus.example.com";
  assertEquals(defaultManusGatewayUrl({ manusGatewayUrl: custom }), custom);
  assertEquals(defaultManusGatewayUrl({}), MANUS_GATEWAY_URL);
});

Deno.test(
  "allowedGatewayHosts merges Manus, WA_GATEWAY_URL and allowlist",
  () => {
    const hosts = allowedGatewayHosts({
      waGatewayUrl: "https://wa-gateway-eta.vercel.app",
      allowList: "extra.example.com",
    });
    assertEquals(hosts.has("wa-gateway-eta.vercel.app"), true);
    assertEquals(hosts.has(new URL(MANUS_GATEWAY_URL).hostname), true);
    assertEquals(hosts.has("extra.example.com"), true);
  },
);
