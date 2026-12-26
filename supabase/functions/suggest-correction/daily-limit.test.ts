import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { withinDailyLimit } from "./daily-limit.ts";

/** Answers the count query with `count`, and records the filters it was asked with. */
function usageLog(count: number, filters: Array<Array<unknown>>): DbClient {
  const query = {
    select: () => query,
    eq: (...filter: Array<unknown>) => (filters.push(filter), query),
    gte: (...filter: Array<unknown>) => {
      filters.push(filter);
      return Promise.resolve({ count, error: null });
    },
  };
  return { from: () => query } as unknown as DbClient;
}

Deno.test("counts the organization's own suggestions of the day", async () => {
  const filters: Array<Array<unknown>> = [];
  const now = new Date("2026-12-25T15:00:00Z");
  assertEquals(
    await withinDailyLimit(usageLog(5, filters), "org-1", now),
    true,
  );
  assertEquals(filters, [
    ["tenant_id", "org-1"],
    ["source", "typingCorrection"],
    ["created_at", "2026-12-25T00:00:00Z"],
  ]);
});

Deno.test("refuses once the day's suggestions are used up", async () => {
  assertEquals(await withinDailyLimit(usageLog(3_000, []), "org-1"), false);
});
