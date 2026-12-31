import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  AIOS_ETA_GATEWAY_HOST,
  AIOS_GATEWAY_HOST,
  allowedGatewayHosts,
  isLineGatewayRefusedError,
  lineGatewayUrl,
  LineGatewayRefusedError,
  MANUS_GATEWAY_URL,
} from "./line-gateway-url.ts";

const ETA_HOST = AIOS_ETA_GATEWAY_HOST;
const ENV_HOST = "wa-custom-env.example.com";

Deno.test("a line without gateway_url uses the Manus gateway", () => {
  assertEquals(lineGatewayUrl({}, ""), MANUS_GATEWAY_URL);
  assertEquals(lineGatewayUrl(null, ""), MANUS_GATEWAY_URL);
  assertEquals(lineGatewayUrl({ gateway_url: "  " }, ""), MANUS_GATEWAY_URL);
});

Deno.test("the eta gateway host is allowed when the env list is empty", () => {
  assertEquals(
    lineGatewayUrl({ gateway_url: `https://${ETA_HOST}/` }, ""),
    `https://${ETA_HOST}`,
  );
});

Deno.test(
  "the gateway's public address is allowed when the env list is empty",
  () => {
    assertEquals(
      lineGatewayUrl({ gateway_url: `https://${AIOS_GATEWAY_HOST}` }, ""),
      `https://${AIOS_GATEWAY_HOST}`,
    );
  },
);

Deno.test("an env-listed host is allowed", () => {
  assertEquals(
    lineGatewayUrl({ gateway_url: `https://${ENV_HOST}/path` }, ENV_HOST),
    `https://${ENV_HOST}`,
  );
});

Deno.test("a disallowed custom host refuses without the Manus URL", () => {
  assertThrows(
    () => lineGatewayUrl({ gateway_url: "https://evil.example.com" }, ENV_HOST),
    LineGatewayRefusedError,
    "not allowed",
  );
  try {
    lineGatewayUrl({ gateway_url: "https://evil.example.com" }, ENV_HOST);
  } catch (error) {
    assertEquals(isLineGatewayRefusedError(error), true);
    if (isLineGatewayRefusedError(error)) {
      assertEquals(error.detail.reason, "host_not_allowed");
      assertEquals(error.detail.host, "evil.example.com");
    }
  }
});

Deno.test("a malformed gateway_url is refused", () => {
  assertThrows(
    () => lineGatewayUrl({ gateway_url: "not a url" }, ENV_HOST),
    LineGatewayRefusedError,
    "not a valid https URL",
  );
});

Deno.test(
  "http, a port or credentials on a set gateway_url are refused",
  () => {
    for (const gateway_url of [
      `http://${ETA_HOST}`,
      `https://${ETA_HOST}:8443`,
      `https://user:pw@${ETA_HOST}`,
      `https://:pw@${ETA_HOST}`,
    ]) {
      assertThrows(
        () => lineGatewayUrl({ gateway_url }, ENV_HOST),
        LineGatewayRefusedError,
      );
    }
  },
);

Deno.test("allowedGatewayHosts always includes Manus and eta", () => {
  const hosts = allowedGatewayHosts("");
  assertEquals(hosts.has(new URL(MANUS_GATEWAY_URL).hostname), true);
  assertEquals(hosts.has(ETA_HOST), true);
});
