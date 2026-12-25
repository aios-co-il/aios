import { assertEquals } from "jsr:@std/assert@1";
import { SYSTEM_AI_TENANT_ID } from "../../openai/resolve-key.ts";
import { liveCorrectionOn } from "./enabled.ts";

function env(values: Record<string, string>) {
  return (name: string) => values[name];
}

Deno.test("liveCorrectionOn", () => {
  const production = env({ APP_ENV: "production" });
  assertEquals(liveCorrectionOn(SYSTEM_AI_TENANT_ID, production), true);
  assertEquals(liveCorrectionOn("another", production), false);
  assertEquals(liveCorrectionOn("another", env({})), false);
  assertEquals(liveCorrectionOn("another", env({ APP_ENV: "staging" })), true);

  const listed = env({ LIVE_CORRECTION_TENANTS: "a, b" });
  assertEquals(liveCorrectionOn("b", listed), true);
  assertEquals(liveCorrectionOn(SYSTEM_AI_TENANT_ID, listed), false);
  assertEquals(
    liveCorrectionOn("any", env({ LIVE_CORRECTION_TENANTS: "*" })),
    true,
  );
  assertEquals(
    liveCorrectionOn(undefined, env({ LIVE_CORRECTION_TENANTS: "*" })),
    false,
  );
});
