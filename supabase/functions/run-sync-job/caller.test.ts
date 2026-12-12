import { assertStrictEquals } from "jsr:@std/assert@1";

import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { servedHandler } from "../_shared/testing/served-handler.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { runCallerAllowed } from "./caller.ts";

/** A run request with this Authorization header. */
function req(authorization?: string, method = "POST") {
  return new Request("http://fn.test/run-sync-job", {
    method,
    headers: authorization ? { Authorization: authorization } : {},
    body: method === "POST" ? '{"jobId":"job-1"}' : null,
  });
}

const ENV = (name: string) =>
  ({ SUPABASE_SERVICE_ROLE_KEY: "service-role-key" })[name];

Deno.test("run-sync-job runs only for the service role", async (t) => {
  await t.step("the service-role key is allowed", () => {
    assertStrictEquals(
      runCallerAllowed(req("Bearer service-role-key"), ENV),
      true,
    );
  });

  await t.step("a gateway-verified service_role JWT is allowed", () => {
    const key = fakeJwt({ role: "service_role" });
    assertStrictEquals(runCallerAllowed(req(`Bearer ${key}`), ENV), true);
  });

  await t.step("the anon key, a user and no header are refused", () => {
    const user = fakeJwt({ role: "authenticated", sub: "u1" });
    assertStrictEquals(runCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV), false);
    assertStrictEquals(runCallerAllowed(req(`Bearer ${user}`), ENV), false);
    assertStrictEquals(runCallerAllowed(req(), ENV), false);
  });
});

Deno.test({
  name: "run-sync-job answers 401 to a user without reading the job",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const handler = await servedHandler(new URL("./index.ts", import.meta.url));
    const network = recordNetwork([]);
    const warn = console.warn;
    console.warn = () => {};
    try {
      const user = fakeJwt({ role: "authenticated", sub: "u1" });
      assertStrictEquals((await handler(req(`Bearer ${user}`))).status, 401);
      assertStrictEquals(
        (await handler(req(`Bearer ${ANON_KEY}`))).status,
        401,
      );
      assertStrictEquals((await handler(req())).status, 401);
      const preflight = await handler(req(undefined, "OPTIONS"));
      assertStrictEquals(preflight.status, 200);
      assertStrictEquals(network.calls.length, 0);
    } finally {
      console.warn = warn;
      network.restore();
    }
  },
});
