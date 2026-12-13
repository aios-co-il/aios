import { assertEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { workerCallerAllowed } from "./caller.ts";

const env = (name: string) =>
  name === "SUPABASE_SERVICE_ROLE_KEY" ? "service-key" : undefined;
const post = (bearer: string) =>
  new Request("https://x/functions/v1/scheduled-report-worker", {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}` },
  });

Deno.test("the worker accepts Vault's service_role JWT", () => {
  assertEquals(
    workerCallerAllowed(post(fakeJwt({ role: "service_role" })), env),
    true,
  );
});

Deno.test("the worker accepts the function's own service key", () => {
  assertEquals(workerCallerAllowed(post("service-key"), env), true);
});

Deno.test("the worker refuses the anon key and a user JWT", () => {
  assertEquals(workerCallerAllowed(post(ANON_KEY), env), false);
  assertEquals(
    workerCallerAllowed(post(fakeJwt({ role: "authenticated" })), env),
    false,
  );
});
