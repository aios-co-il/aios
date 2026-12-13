import { assertStrictEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";

import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { remindersCallerAllowed } from "./caller.ts";
import { handleReminders as handler } from "./handler.ts";

function req(authorization?: string, method = "POST") {
  return new Request("http://fn.test/check-meeting-reminders", {
    method,
    headers: authorization ? { Authorization: authorization } : {},
  });
}
function ENV(name: string): string | undefined {
  return (
    { SUPABASE_SERVICE_ROLE_KEY: "service-role-key" } as Record<string, string>
  )[name];
}

Deno.test(
  "check-meeting-reminders runs only for the service role",
  async (t) => {
    await t.step("the service-role key is allowed", () => {
      assertStrictEquals(
        remindersCallerAllowed(req("Bearer service-role-key"), ENV),
        true,
      );
    });
    await t.step("a gateway-verified service_role JWT is allowed", () => {
      const vaultKey = fakeJwt({ role: "service_role" });
      assertStrictEquals(
        remindersCallerAllowed(req(`Bearer ${vaultKey}`), ENV),
        true,
      );
    });
    await t.step("the anon key, a user and no header are refused", () => {
      const user = fakeJwt({ role: "authenticated", sub: "u1" });
      assertStrictEquals(
        remindersCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV),
        false,
      );
      assertStrictEquals(
        remindersCallerAllowed(req(`Bearer ${user}`), ENV),
        false,
      );
      assertStrictEquals(remindersCallerAllowed(req(), ENV), false);
    });
  },
);

Deno.test({
  name: "check-meeting-reminders answers 401 to the anon key without reading or sending anything",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const network = recordNetwork([]);
    const warn = console.warn;
    console.warn = () => {};
    try {
      const anon = await handler(req(`Bearer ${ANON_KEY}`));
      assertStrictEquals(anon.status, 401);
      const preflight = await handler(req(undefined, "OPTIONS"));
      assertStrictEquals(preflight.status, 200);
      assertStrictEquals(network.calls.length, 0);
    } finally {
      console.warn = warn;
      network.restore();
    }
  },
});
