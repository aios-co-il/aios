import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executorClient } from "../run-ai-agent/executors/executor-client.test-fixture.ts";
import { holdForApproval } from "./hold-for-approval.ts";
import type { PausedRun } from "./resume-run.ts";

const RUN: PausedRun = {
  id: "run-1",
  tenant_id: "tenant-1",
  automation_id: "auto-1",
  delay_step_id: "delay",
  payload: { contact_name: "דנה", phone: "0500000001" },
  status_guard: null,
  reply_guard: null,
  approved_at: null,
};

const STEPS = [
  {
    id: "delay",
    parent_step_id: null,
    step_type: "delay",
    action_type: null,
    configuration: {},
  },
  {
    id: "send",
    parent_step_id: "delay",
    step_type: "action",
    action_type: "send_template_to_contact",
    configuration: { template_id: "template-1" },
  },
];

/** Holds the run against a database that answers with these rows. */
async function hold(tables: Record<string, unknown> = {}, run = RUN) {
  const queued: Array<Record<string, unknown>> = [];
  const reads: Array<URL> = [];
  const writes: Array<string> = [];
  const rows: Record<string, unknown> = {
    tenant_agent_approval_settings: { follow_ups_require_approval: true },
    automation_flow_steps: STEPS,
    automations: { name: "מעקב הסכם" },
    ai_agents: [{ id: "agent", is_carmen: true, active: true }],
    message_templates: [
      {
        id: "template-1",
        name: "תזכורת",
        body_text: "היי {{name}}, מה שלומך?",
      },
    ],
    automation_delayed_runs: [{ id: "run-1" }],
    ...tables,
  };
  const { context } = executorClient(async (request: Request) => {
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1) ?? "";
    if (request.method !== "GET") {
      writes.push(table);
    }
    if (table === "agent_approval_queue" && request.method === "POST") {
      queued.push(await request.clone().json());
      return [];
    }
    reads.push(url);
    const answer = rows[table];
    if (answer === undefined) {
      throw new Error(`Unexpected request: ${request.url}`);
    }
    return answer;
  });
  const held = await holdForApproval(context.supabase, run);
  return { held, queued, reads, writes };
}

describe("holdForApproval", () => {
  it("queues the message for the run's own org", async () => {
    const { held, queued, reads, writes } = await hold();

    assertEquals(held, true);
    // An approval that is answered at once must find the run already held.
    assertEquals(writes, ["automation_delayed_runs", "agent_approval_queue"]);
    assertEquals(queued.length, 1);
    const [row] = queued;
    assertEquals(
      [row.tenant_id, row.agent_id, row.tool_name, row.status],
      ["tenant-1", "agent", "release_follow_up", "pending"],
    );
    assertEquals(row.tool_input, {
      delayed_run_id: "run-1",
      automation: "מעקב הסכם",
      contact: "דנה, 0500000001",
      messages: ["היי {{name}}, מה שלומך?"],
    });
    for (const url of reads) {
      const isFlow = url.pathname.endsWith("/automation_flow_steps");
      assertEquals(
        url.searchParams.get(isFlow ? "automation_id" : "tenant_id"),
        isFlow ? "eq.auto-1" : "eq.tenant-1",
      );
    }
  });

  it("lets an approved run go on, and asks again once a step was edited", async () => {
    const approved = { ...RUN, approved_at: "2026-12-24T09:00:00Z" };
    const [{ context }] = (await hold()).queued;
    const agent_approval_queue = { context };
    const textEdited = [{ id: "template-1", name: "x", body_text: "אחר" }];
    const recipientEdited = [
      STEPS[0],
      {
        ...STEPS[1],
        configuration: { template_id: "template-1", channel: "x" },
      },
    ];

    const same = await hold({ agent_approval_queue }, approved);
    assertEquals([same.held, same.queued.length], [false, 0]);
    for (const edit of [
      { message_templates: textEdited },
      { automation_flow_steps: recipientEdited },
    ]) {
      const again = await hold({ agent_approval_queue, ...edit }, approved);
      assertEquals([again.held, again.queued.length], [true, 1]);
    }
  });

  it("queues nothing when the run is no longer claimed", async () => {
    await assertRejects(
      () => hold({ automation_delayed_runs: [] }),
      Error,
      "no longer claimed",
    );
  });

  for (const row of [{ follow_ups_require_approval: false }, null]) {
    it(`lets the run go on with settings ${JSON.stringify(row)}`, async () => {
      const { held, queued } = await hold({
        tenant_agent_approval_settings: row,
      });

      assertEquals(held, false);
      assertEquals(queued, []);
    });
  }

  it("lets a run with nothing to a contact go on", async () => {
    const update = { ...STEPS[1], action_type: "update_status" };
    const { held, queued } = await hold({
      automation_flow_steps: [STEPS[0], update],
    });

    assertEquals(held, false);
    assertEquals(queued, []);
  });

  it("fails the run when the switch can't be read or no agent lists it", async () => {
    const down = new Response(JSON.stringify({ message: "down" }), {
      status: 500,
    });

    await assertRejects(() => hold({ tenant_agent_approval_settings: down }));
    await assertRejects(() => hold({ ai_agents: [] }), Error, "no agent");
  });
});
