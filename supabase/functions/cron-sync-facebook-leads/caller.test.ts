import { assertStrictEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { syncCallerAllowed } from "./caller.ts";

function req(authorization?: string, method = "POST") {
  return new Request("http://fn.test/cron-sync-facebook-leads", {
    method,
    headers: authorization ? { Authorization: authorization } : {},
  });
}
const ENV = (name: string) =>
  ({ SUPABASE_SERVICE_ROLE_KEY: "service-role-key" })[name];

Deno.test(
  "cron-sync-facebook-leads runs only for the service role",
  async (t) => {
    await t.step("the service-role key is allowed", () => {
      assertStrictEquals(
        syncCallerAllowed(req("Bearer service-role-key"), ENV),
        true,
      );
    });
    await t.step("a gateway-verified service_role JWT is allowed", () => {
      const vaultKey = fakeJwt({ role: "service_role" });
      assertStrictEquals(
        syncCallerAllowed(req(`Bearer ${vaultKey}`), ENV),
        true,
      );
    });
    await t.step("the anon key, a user and no header are refused", () => {
      const user = fakeJwt({ role: "authenticated", sub: "u1" });
      assertStrictEquals(
        syncCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV),
        false,
      );
      assertStrictEquals(syncCallerAllowed(req(`Bearer ${user}`), ENV), false);
      assertStrictEquals(syncCallerAllowed(req(), ENV), false);
    });
  },
);

Deno.test({
  name: "cron-sync-facebook-leads answers 401 to the anon key without reading anything",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const handler = await stdServedHandler(() => import("./index.ts"));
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
