import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { lineGatewayUrl, MANUS_GATEWAY_URL } from "./line-gateway-url.ts";

const NEW_HOST = "wa-gateway-eta.vercel.app";

Deno.test("a line without gateway_url uses the Manus gateway", () => {
  assertEquals(lineGatewayUrl({}, ""), MANUS_GATEWAY_URL);
  assertEquals(lineGatewayUrl(null, ""), MANUS_GATEWAY_URL);
  assertEquals(lineGatewayUrl({ gateway_url: "  " }, ""), MANUS_GATEWAY_URL);
});

Deno.test("an allowed gateway host is used, without a trailing path", () => {
  assertEquals(
    lineGatewayUrl({ gateway_url: `https://${NEW_HOST}/` }, NEW_HOST),
    `https://${NEW_HOST}`,
  );
});

Deno.test("a host that is not allowed falls back to Manus", () => {
  assertEquals(
    lineGatewayUrl({ gateway_url: "https://evil.example.com" }, NEW_HOST),
    MANUS_GATEWAY_URL,
  );
  assertEquals(
    lineGatewayUrl({ gateway_url: `https://${NEW_HOST}` }, ""),
    MANUS_GATEWAY_URL,
  );
});

Deno.test("http, a port or credentials fall back to Manus", () => {
  for (const gateway_url of [
    `http://${NEW_HOST}`,
    `https://${NEW_HOST}:8443`,
    `https://user:pw@${NEW_HOST}`,
    `https://:pw@${NEW_HOST}`,
    "not a url",
  ]) {
    assertEquals(lineGatewayUrl({ gateway_url }, NEW_HOST), MANUS_GATEWAY_URL);
  }
});
