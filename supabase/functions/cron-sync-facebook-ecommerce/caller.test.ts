import { assertStrictEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { cronCallerAllowed } from "./caller.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
function ENV(name: string): string | undefined {
  return (
    { SUPABASE_SERVICE_ROLE_KEY: "service-role-key" } as Record<string, string>
  )[name];
}

function req(authorization?: string, method = "POST") {
  return new Request(SUPABASE_URL, {
    method,
    headers: authorization ? { Authorization: authorization } : {},
  });
}

Deno.test(
  "cron-sync-facebook-ecommerce runs only for the service role",
  async (t) => {
    await t.step("the service-role key is allowed", () => {
      assertStrictEquals(
        cronCallerAllowed(req("Bearer service-role-key"), ENV),
        true,
      );
    });
    await t.step("a gateway-verified service_role JWT is allowed", () => {
      const vaultKey = fakeJwt({ role: "service_role" });
      assertStrictEquals(
        cronCallerAllowed(req(`Bearer ${vaultKey}`), ENV),
        true,
      );
    });
    await t.step("the anon key, a user and no header are refused", () => {
      const user = fakeJwt({ role: "authenticated", sub: "u1" });
      assertStrictEquals(
        cronCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV),
        false,
      );
      assertStrictEquals(cronCallerAllowed(req(`Bearer ${user}`), ENV), false);
      assertStrictEquals(cronCallerAllowed(req(), ENV), false);
    });
  },
);

Deno.test({
  name: "cron-sync-facebook-ecommerce answers 401 to the anon key without reading anything",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const http = fakeSupabaseHttp({ supabaseUrl: SUPABASE_URL });
    const warn = console.warn;
    console.warn = () => {};
    try {
      const [anon, preflight] = await withRuntime(
        {
          env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" },
          fetch: http.fetch,
        },
        async () => {
          const handle = await servedHandler(
            new URL("./index.ts", import.meta.url),
          );
          return [
            await handle(req(`Bearer ${ANON_KEY}`)),
            await handle(req(undefined, "OPTIONS")),
          ];
        },
      );
      assertStrictEquals(anon.status, 401);
      assertStrictEquals(await anon.text(), '{"error":"unauthorized"}');
      assertStrictEquals(preflight.status, 200);
      assertStrictEquals(http.calls.length, 0);
    } finally {
      console.warn = warn;
    }
  },
});
