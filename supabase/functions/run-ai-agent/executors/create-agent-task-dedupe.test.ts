import {
  assert,
  assertEquals,
  assertMatch,
  assertObjectMatch,
  assertRejects,
} from "jsr:@std/assert@1";
import { executeCreateAgentTask } from "./create-agent-task.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

const USER = "ac7b2493-dcfa-47d8-80cc-b3900a406c46";
const DAILY = {
  title: "Daily reminder: Family Link",
  schedule_type: "daily",
  scheduled_at: "2099-01-02T05:30:00Z",
} as const;

function existingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "existing",
    title: "תזכורת יומית: Family Link",
    status: "pending",
    schedule_type: "recurring",
    scheduled_at: null,
    next_run: "2099-01-02T05:30:00Z",
    agent_id: "agent",
    created_by: USER,
    cron_expression: "30 7 * * *",
    timezone: "Asia/Jerusalem",
    result: null,
    ...overrides,
  };
}

const INSERTED = { ...existingRow(), id: "new", title: DAILY.title };

/** A caller known by phone, so no destination is looked up; agent_tasks GET returns `rows`; POST returns `insert` (a row or a Response). */
function tasksFixture(
  rows: Array<unknown>,
  overrides: Partial<ToolExecutionContext> = {},
  insert: unknown = INSERTED,
) {
  return executorClient(
    (request) => (request.method === "POST" ? insert : rows),
    200,
    {
      agentId: "agent",
      actorUserId: USER,
      callerPhone: "+972500000000",
      ...overrides,
    },
  );
}

function getQuery(fixture: ReturnType<typeof tasksFixture>) {
  const get = fixture.calls.find((call) => call.method === "GET");
  assert(get);
  return new URL(get.url).searchParams;
}

Deno.test(
  "a same-slot recurring task with a prefix-variant title is returned, not inserted",
  async () => {
    const fixture = tasksFixture([existingRow()], {
      callerPhone: "+972500000000",
    });
    const result = await executeCreateAgentTask(DAILY, fixture.context);

    assert("agent_task_id" in result);
    assertEquals(result.deduped, true);
    assertEquals(result.agent_task_id, "existing");
    assertEquals(result.reminder_phone, "+972500000000");
    assertEquals(
      fixture.calls.map((call) => call.method),
      ["GET"],
    );
    const query = getQuery(fixture);
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.get("agent_id"), "eq.agent");
    assertEquals(query.get("created_by"), `eq.${USER}`);
    assertEquals(query.get("enabled"), "eq.true");
    assertEquals(query.get("schedule_type"), "eq.recurring");
    assertEquals(query.get("cron_expression"), "eq.30 7 * * *");
  },
);

Deno.test(
  "a task without a requester only matches tasks without one",
  async () => {
    const fixture = tasksFixture([], { actorUserId: null });
    await executeCreateAgentTask(DAILY, fixture.context);
    assertEquals(getQuery(fixture).get("created_by"), "is.null");
  },
);

Deno.test(
  "the same reminder for another destination is inserted with its own key",
  async () => {
    const fixture = tasksFixture(
      [existingRow({ result: { notify: { chat_id: "120363@g.us" } } })],
      {
        waNotify: {
          surface: "whatsapp",
          chat_id: "972500000000@c.us",
          connection_user_id: "owner",
          integration_id: "line",
        },
      },
    );
    const result = await executeCreateAgentTask(DAILY, fixture.context);

    assert("agent_task_id" in result);
    assertEquals(result.deduped, false);
    assertEquals(result.agent_task_id, "new");
    const post = fixture.calls.find((call) => call.method === "POST");
    assert(post && post.body !== null && typeof post.body === "object");
    assertObjectMatch(post.body, {
      cron_expression: "30 7 * * *",
      created_by: USER,
    });
    assertMatch(
      String((post.body as Record<string, unknown>).recurring_dedupe_key),
      /^[0-9a-f]{64}$/,
    );
  },
);

Deno.test("a different reminder at the same time is inserted", async () => {
  const fixture = tasksFixture([existingRow({ title: "לשלם חשבון חשמל" })]);
  const result = await executeCreateAgentTask(DAILY, fixture.context);
  assert("agent_task_id" in result);
  assertEquals(result.deduped, false);
});

/** POST loses a race on the dedupe index; the re-read by key returns `winner`. */
function raceFixture(winner: unknown) {
  return executorClient(
    (request) => {
      if (request.method === "POST") {
        return new Response(
          JSON.stringify({
            code: "23505",
            message:
              'duplicate key value violates unique constraint "agent_tasks_recurring_dedupe_uniq"',
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }
      return new URL(request.url).searchParams.has("recurring_dedupe_key")
        ? winner
        : [];
    },
    200,
    { agentId: "agent", actorUserId: USER, callerPhone: "+972500000000" },
  );
}

Deno.test(
  "a concurrent insert of the same slot returns the winning task",
  async () => {
    const fixture = raceFixture(existingRow({ id: "winner" }));
    const result = await executeCreateAgentTask(DAILY, fixture.context);

    assert("agent_task_id" in result);
    assertEquals(result.deduped, true);
    assertEquals(result.agent_task_id, "winner");
    const post = fixture.calls.find((call) => call.method === "POST");
    const key = (post?.body as Record<string, unknown>).recurring_dedupe_key;
    const last = fixture.calls.at(-1);
    assert(last);
    const reread = new URL(last.url).searchParams;
    assertEquals(reread.get("recurring_dedupe_key"), `eq.${key}`);
    assertEquals(reread.get("tenant_id"), "eq.t1");
  },
);

Deno.test(
  "a race winner whose own fields no longer match the key is not returned",
  async () => {
    const fixture = raceFixture(
      existingRow({ id: "edited", title: "לשלם חשבון חשמל" }),
    );
    await assertRejects(
      () => executeCreateAgentTask(DAILY, fixture.context),
      Error,
      "agent_tasks edited holds recurring_dedupe_key",
    );
  },
);

Deno.test(
  "another unique violation is not mistaken for a duplicate",
  async () => {
    const fixture = tasksFixture(
      [],
      {},
      new Response(
        JSON.stringify({
          code: "23505",
          message: 'violates unique constraint "agent_tasks_pkey"',
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      ),
    );
    await assertRejects(() => executeCreateAgentTask(DAILY, fixture.context));
  },
);

for (const runningAgentTaskId of [
  "11111111-1111-4111-8111-111111111111",
  null,
]) {
  Deno.test(
    `a task run cannot create a recurring task (running id ${runningAgentTaskId})`,
    async () => {
      const fixture = tasksFixture([], { surface: "task", runningAgentTaskId });
      await assertRejects(
        () => executeCreateAgentTask(DAILY, fixture.context),
        Error,
        "בזמן הרצת משימה מתוזמנת",
      );
      assertEquals(fixture.calls, []);
    },
  );
}

Deno.test("a task run may still create a one-off task", async () => {
  const fixture = tasksFixture(
    [],
    { surface: "task" },
    { ...INSERTED, schedule_type: "once" },
  );
  const result = await executeCreateAgentTask(
    { title: "follow up" },
    fixture.context,
  );
  assert("agent_task_id" in result);
  assertEquals(result.deduped, false);
  const post = fixture.calls.find((call) => call.method === "POST");
  assertObjectMatch(post?.body as Record<string, unknown>, {
    recurring_dedupe_key: null,
  });
});
