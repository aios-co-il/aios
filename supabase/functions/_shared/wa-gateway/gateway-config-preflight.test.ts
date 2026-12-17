import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { inspectLineGatewaySettings } from "./gateway-config-preflight.ts";

Deno.test(
  "inspectLineGatewaySettings is quiet when gateway_url is absent",
  () => {
    assertEquals(inspectLineGatewaySettings({}), null);
  },
);

Deno.test("inspectLineGatewaySettings reports disallowed host", () => {
  const issue = inspectLineGatewaySettings(
    { gateway_url: "https://wa-gateway-eta.vercel.app" },
    {},
  );
  assertEquals(issue?.code, "gateway_url_host_not_allowed");
  assertEquals(issue?.configured_host, "wa-gateway-eta.vercel.app");
});
