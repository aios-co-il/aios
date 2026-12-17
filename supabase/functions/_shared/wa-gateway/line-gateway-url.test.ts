import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  LineGatewayConfigError,
  lineGatewayUrl,
  lineRoute,
  MANUS_GATEWAY_URL,
  resolveLineGatewayUrl,
} from "./line-gateway-url.ts";
import type { GatewayEnv } from "./gateway-env.ts";

const NEW_HOST = "wa-gateway-eta.vercel.app";
const env = (partial: Partial<GatewayEnv>): GatewayEnv => ({
  allowList: partial.allowList,
  manusGatewayUrl: partial.manusGatewayUrl,
  waGatewayUrl: partial.waGatewayUrl,
});

Deno.test("a line without gateway_url uses the Manus gateway", () => {
  assertEquals(lineGatewayUrl({}, env({})), MANUS_GATEWAY_URL);
  assertEquals(lineGatewayUrl(null, env({})), MANUS_GATEWAY_URL);
  assertEquals(
    lineGatewayUrl({ gateway_url: "  " }, env({})),
    MANUS_GATEWAY_URL,
  );
});

Deno.test(
  "WA_GATEWAY_URL hostname is allowed without WA_GATEWAY_ALLOWED_HOSTS",
  () => {
    const e = env({ waGatewayUrl: `https://${NEW_HOST}` });
    assertEquals(
      lineGatewayUrl({ gateway_url: `https://${NEW_HOST}/` }, e),
      `https://${NEW_HOST}`,
    );
  },
);

Deno.test(
  "an allowed gateway host from WA_GATEWAY_ALLOWED_HOSTS is used",
  () => {
    assertEquals(
      lineGatewayUrl(
        { gateway_url: `https://${NEW_HOST}/` },
        env({ allowList: NEW_HOST }),
      ),
      `https://${NEW_HOST}`,
    );
  },
);

Deno.test(
  "a host that is not allowed fails loudly instead of falling back to Manus",
  () => {
    assertThrows(
      () =>
        lineGatewayUrl(
          { gateway_url: "https://evil.example.com" },
          env({ allowList: NEW_HOST }),
        ),
      LineGatewayConfigError,
      "not allowed",
    );
    assertThrows(
      () =>
        lineGatewayUrl(
          { gateway_url: `https://${NEW_HOST}` },
          env({ allowList: "", waGatewayUrl: undefined }),
        ),
      LineGatewayConfigError,
      "not allowed",
    );
  },
);

Deno.test("http, a port or credentials on a configured URL fail loudly", () => {
  for (const gateway_url of [
    `http://${NEW_HOST}`,
    `https://${NEW_HOST}:8443`,
    `https://user:pw@${NEW_HOST}`,
    `https://:pw@${NEW_HOST}`,
    "not a url",
  ]) {
    assertThrows(
      () => lineGatewayUrl({ gateway_url }, env({ allowList: NEW_HOST })),
      LineGatewayConfigError,
    );
  }
});

Deno.test("lineRoute marks explicit gateway_url as own", () => {
  const e = env({ waGatewayUrl: `https://${NEW_HOST}` });
  const own = lineRoute(
    { gateway_url: `https://${NEW_HOST}` },
    MANUS_GATEWAY_URL,
    e,
  );
  assertEquals(own.own, true);
  assertEquals(own.base, `https://${NEW_HOST}`);
  const legacy = lineRoute({}, MANUS_GATEWAY_URL, e);
  assertEquals(legacy.own, false);
});

Deno.test(
  "prod incident: wa-gateway line + empty allowlist rejects send URL resolution",
  () => {
    const settings = { gateway_url: `https://${NEW_HOST}` };
    const prodEnv = env({});
    assertThrows(
      () => resolveLineGatewayUrl(settings, prodEnv),
      LineGatewayConfigError,
      "not allowed",
    );
  },
);
