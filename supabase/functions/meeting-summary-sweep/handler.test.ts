import { assertEquals } from "jsr:@std/assert@1";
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
      req.headers.get("Authorization") === "Bearer service-key",
    createSupabase: emptyDb,
    writeSummary: () => Promise.resolve(),
    waitUntil: (job) => work.push(job),
  });

  await t.step("refuses a caller without the service-role key", async () => {
    const res = await handle(post("other"));

    assertEquals(res.status, 401);
  });

  await t.step("claims nothing when no request is overdue", async () => {
    const res = await handle(post("service-key"));

    assertEquals(await res.json(), { claimed: null });
    assertEquals(work.length, 0);
  });
});
