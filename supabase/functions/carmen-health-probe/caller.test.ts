import { assertStrictEquals } from "jsr:@std/assert@1";
import { probeCallerAllowed, probeEarlyResponse } from "./caller.ts";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";

function env(values: Record<string, string>) {
  return (name: string) => values[name];
}
function req(authorization?: string, method = "POST") {
  return new Request("http://fn.test/", {
    method,
    headers: authorization ? { Authorization: authorization } : {},
  });
}
const ENV = env({ SUPABASE_SERVICE_ROLE_KEY: "service-role-key" });

Deno.test("carmen-health-probe runs only for the service role", async (t) => {
  await t.step("the service-role key is allowed", () => {
    assertStrictEquals(
      probeCallerAllowed(req("Bearer service-role-key"), ENV),
      true,
    );
  });
  await t.step("a gateway-verified service_role JWT is allowed", () => {
    const vaultKey = fakeJwt({ role: "service_role" });
    assertStrictEquals(
      probeCallerAllowed(req(`Bearer ${vaultKey}`), ENV),
      true,
    );
  });
  await t.step("a key from SUPABASE_SECRET_KEYS is allowed", () => {
    const withSecret = env({
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_x" }),
    });
    assertStrictEquals(
      probeCallerAllowed(req("Bearer sb_secret_x"), withSecret),
      true,
    );
  });
  await t.step("the public anon key is refused", () => {
    assertStrictEquals(
      probeCallerAllowed(req(`Bearer ${ANON_KEY}`), ENV),
      false,
    );
  });
  await t.step("a signed-in user is refused", () => {
    const user = fakeJwt({ role: "authenticated", sub: "u1" });
    assertStrictEquals(probeCallerAllowed(req(`Bearer ${user}`), ENV), false);
  });
  await t.step("no Authorization header is refused", () => {
    assertStrictEquals(probeCallerAllowed(req(), ENV), false);
  });
  await t.step("the preflight is answered without a key", () => {
    assertStrictEquals(
      probeEarlyResponse(req(undefined, "OPTIONS"))?.status,
      200,
    );
  });
  await t.step("a refused caller gets 401 before the probe runs", () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      assertStrictEquals(
        probeEarlyResponse(req(`Bearer ${ANON_KEY}`))?.status,
        401,
      );
    } finally {
      console.warn = warn;
    }
  });
});
