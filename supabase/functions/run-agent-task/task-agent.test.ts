import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { findTaskAgent } from "./task-agent.ts";

type Agent = { id: string; tenant_id: string; active: boolean };
const AGENTS: Array<Agent> = [
  { id: "other-active", tenant_id: "t-other", active: true },
  { id: "mine-inactive", tenant_id: "t-mine", active: false },
  { id: "mine-active", tenant_id: "t-mine", active: true },
  { id: "foreign-own", tenant_id: "t-other", active: true },
];

/** A fake supabase client that applies eq filters to AGENTS and records them. */
function fakeDb(agents: Array<Agent>) {
  const queries: Array<Array<[string, unknown]>> = [];
  const db = {
    from(table: string) {
      assertStrictEquals(table, "ai_agents");
      const filters: Array<[string, unknown]> = [];
      queries.push(filters);
      const q = {
        select: () => q,
        limit: () => q,
        eq(col: string, val: unknown) {
          filters.push([col, val]);
          return q;
        },
        maybeSingle: async () => ({
          data:
            agents.find((a) =>
              filters.every(
                ([c, v]) => (a as Record<string, unknown>)[c] === v,
              ),
            ) ?? null,
        }),
      };
      return q;
    },
  };
  return { db, queries };
}

Deno.test("findTaskAgent stays inside the task's tenant", async (t) => {
  await t.step("the task's own agent of its tenant", async () => {
    const { db } = fakeDb(AGENTS);
    const agent = await findTaskAgent(db, {
      agent_id: "mine-active",
      tenant_id: "t-mine",
    });
    assertStrictEquals(agent?.id, "mine-active");
  });
  await t.step(
    "an agent id of another tenant falls back to this tenant's active agent",
    async () => {
      const { db } = fakeDb(AGENTS);
      const agent = await findTaskAgent(db, {
        agent_id: "foreign-own",
        tenant_id: "t-mine",
      });
      assertStrictEquals(agent?.id, "mine-active");
    },
  );
  await t.step(
    "a missing agent falls back within the tenant, never to another tenant",
    async () => {
      const { db, queries } = fakeDb(AGENTS);
      const agent = await findTaskAgent(db, {
        agent_id: "gone",
        tenant_id: "t-mine",
      });
      assertStrictEquals(agent?.id, "mine-active");
      assertEquals(queries[1], [
        ["tenant_id", "t-mine"],
        ["active", true],
      ]);
    },
  );
  await t.step("a tenant with no active agent gets none", async () => {
    const { db } = fakeDb(AGENTS.filter((a) => a.id !== "mine-active"));
    assertStrictEquals(
      await findTaskAgent(db, { agent_id: "gone", tenant_id: "t-mine" }),
      null,
    );
  });
  await t.step(
    "a task without a tenant gets no agent and runs no query",
    async () => {
      const { db, queries } = fakeDb(AGENTS);
      assertStrictEquals(
        await findTaskAgent(db, { agent_id: "mine-active", tenant_id: null }),
        null,
      );
      assertStrictEquals(queries.length, 0);
    },
  );
});
