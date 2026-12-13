import { assertStrictEquals } from "jsr:@std/assert@1";

import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { servedHandler } from "../_shared/testing/served-handler.ts";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { queueCallerAllowed } from "./caller.ts";

/** A queue request with this Authorization header. */
function req(authorization?: string, method = "POST") {
  return new Request("http://fn.test/process-job-queue", {
    method,
    headers: authorization ? { Authorization: authorization } : {},
    body: method === "POST" ? "{}" : null,
  });
}

const ENV = (name: string) =>
  ({ SUPABASE_SERVICE_ROLE_KEY: "service-role-key" })[name];

Deno.test("process-job-queue runs only for the service role", async (t) => {
  await t.step("the service-role key is allowed", () => {
    assertStrictEquals(
      queueCallerAllowed(req("Bearer service-role-key"), ENV),
      true,
    );
  });

  await t.step("a gateway-verified service_role JWT is allowed", () => {
    const key = fakeJwt({ role: "service_role" });
    assertStrictEquals(queueCallerAllowed(req(`Bearer ${key}`), ENV), true);
  });

  await t.step("the anon key, a user and no header are refused", () => {
    const user = fakeJwt({ role: "authenticated", sub: "u1" });
    assertStrictEquals(
      queueCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV),
      false,
    );
    assertStrictEquals(queueCallerAllowed(req(`Bearer ${user}`), ENV), false);
    assertStrictEquals(queueCallerAllowed(req(), ENV), false);
  });
});

Deno.test({
  name: "process-job-queue answers 401 to a user without claiming a job",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const saved = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map(
      (k) => [k, Deno.env.get(k)] as const,
    );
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
      for (const [k, v] of saved) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
});
