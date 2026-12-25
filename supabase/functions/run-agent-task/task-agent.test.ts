import { FakeTime } from "jsr:@std/testing@1/time";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { findTaskAgent } from "./task-agent.ts";

type Agent = { id: string; tenant_id: string; active: boolean };
const AGENTS: Array<Agent> = [
  { id: "other-active", tenant_id: "t-other", active: true },
  { id: "mine-inactive", tenant_id: "t-mine", active: false },
  { id: "mine-active", tenant_id: "t-mine", active: true },
  { id: "foreign-own", tenant_id: "t-other", active: true },
];

/** The real typed client against the shared REST fixture, recording the tenant filters. */
function fakeDb(agents: Array<Agent>) {
  const http = fakeSupabaseHttp({
    supabaseUrl: "https://task-agent.test",
    tables: { ai_agents: agents },
  });
  const db = createClient<Database>("https://task-agent.test", "fixture", {
    auth: { persistSession: false },
    global: { fetch: http.fetch },
  });
  return { db, queries: http.calls };
}

Deno.test("findTaskAgent stays inside the task's tenant", async (t) => {
  const time = new FakeTime();

  try {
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
        assertEquals(
          [...queries[1].url.searchParams].filter(
            ([key]) => key === "tenant_id" || key === "active",
          ),
          [
            ["tenant_id", "eq.t-mine"],
            ["active", "eq.true"],
          ],
        );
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
  } finally {
    time.restore();
  }
});
