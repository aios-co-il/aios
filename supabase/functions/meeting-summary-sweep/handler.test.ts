import { assertEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { sweepCallerAllowed } from "./caller.ts";
import { createSummarySweepHandler } from "./handler.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** A request with the given bearer. */
function post(token: string): Request {
  return new Request("https://x/functions/v1/meeting-summary-sweep", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

/** A database whose overdue lookup finds nothing. */
function emptyDb(): DbClient {
  const chain: Record<string, unknown> = {};
  for (const step of [
    "select",
    "eq",
    "neq",
    "is",
    "lt",
    "gt",
    "order",
    "limit",
  ]) {
    chain[step] = () => chain;
  }
  chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
  return { from: () => chain } as unknown as DbClient;
}

Deno.test("meeting-summary-sweep", async (t) => {
  const work: Array<Promise<unknown>> = [];
  const handle = createSummarySweepHandler({
    isServiceCaller: (req) =>
      sweepCallerAllowed(req, (name) =>
        name === "SUPABASE_SERVICE_ROLE_KEY" ? "service-key" : undefined,
      ),
    createSupabase: emptyDb,
    markUnanswered: () => Promise.resolve(),
    waitUntil: (job) => work.push(job),
  });

  await t.step("refuses a caller without the service-role key", async () => {
    const res = await handle(post("other"));

    assertEquals(res.status, 401);
  });

  await t.step("refuses the anon key", async () => {
    const res = await handle(post(ANON_KEY));

    assertEquals(res.status, 401);
  });

  await t.step(
    "accepts Vault's service_role JWT that differs from SUPABASE_SERVICE_ROLE_KEY",
    async () => {
      const res = await handle(post(fakeJwt({ role: "service_role" })));

      assertEquals(res.status, 200);
      assertEquals(await res.json(), { claimed: null });
    },
  );

  await t.step("claims nothing when no request is overdue", async () => {
    const res = await handle(post("service-key"));

    assertEquals(await res.json(), { claimed: null });
    assertEquals(work.length, 0);
  });
});
