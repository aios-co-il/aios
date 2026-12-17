import { assertEquals } from "jsr:@std/assert@1";
import { statusGatewayBase } from "./status-gateway.ts";

Deno.test("manus-wa-status maps line_gateway_refused to HTTP 400", async () => {
  const res = statusGatewayBase(
    { gateway_url: "https://evil.example.com" },
    { "Access-Control-Allow-Origin": "*" },
    "line-1",
  );
  assertEquals(res instanceof Response, true);
  assertEquals((res as Response).status, 400);
  assertEquals(await (res as Response).json(), {
    error: "line_gateway_refused",
    reason: "host_not_allowed",
    host: "evil.example.com",
    integrationId: "line-1",
  });
});
