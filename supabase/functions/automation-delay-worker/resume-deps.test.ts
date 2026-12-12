import { assertEquals } from "jsr:@std/assert@1";
import { leadReplyGuard } from "../_shared/automation-delay/reply-guard.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { resumeDeps } from "./resume-deps.ts";

type Row = Record<string, string>;

/** A chat_messages table that answers the eq/gte/limit chain in memory. */
function fakeDb(rows: Array<Row>): DbClient {
  const builder = () => {
    const tests: Array<(row: Row) => boolean> = [];
    const chain = {
      select: () => chain,
      eq: (col: string, value: string) => {
        tests.push((row) => row[col] === value);
        return chain;
      },
      gte: (col: string, value: string) => {
        tests.push((row) => Date.parse(row[col]) >= Date.parse(value));
        return chain;
      },
      limit: (n: number) =>
        Promise.resolve({
          data: rows.filter((row) => tests.every((t) => t(row))).slice(0, n),
          error: null,
        }),
    };
    return chain;
  };
  return { from: () => builder() } as unknown as DbClient;
}

function inbound(createdAt: string): Row {
  return {
    tenant_id: "tenant-1",
    lead_id: "lead-1",
    direction: "inbound",
    created_at: createdAt,
  };
}

Deno.test("leadRepliedSince with a guard from a pause", async (t) => {
  // The run paused at 20:00:00.500; Meta stores a reply at whole seconds.
  const guard = leadReplyGuard(
    true,
    { lead_id: "lead-1" },
    new Date("2026-12-11T20:00:00.500Z"),
  )!;

  await t.step("finds a Meta reply stored in the same second", async () => {
    const deps = resumeDeps(fakeDb([inbound("2026-12-11T20:00:00.000Z")]));
    assertEquals(
      await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
      true,
    );
  });

  await t.step("ignores a reply from the second before", async () => {
    const deps = resumeDeps(fakeDb([inbound("2026-12-11T19:59:59.000Z")]));
    assertEquals(
      await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
      false,
    );
  });

  await t.step(
    "ignores another org's message for the same lead id",
    async () => {
      const deps = resumeDeps(
        fakeDb([
          { ...inbound("2026-12-11T20:05:00.000Z"), tenant_id: "other" },
        ]),
      );
      assertEquals(
        await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
        false,
      );
    },
  );
});
