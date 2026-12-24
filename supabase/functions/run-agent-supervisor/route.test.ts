import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import {
  callRunFunction,
  TENANT_A,
  TOKEN_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";

const SUPERVISOR_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CHILD_A = "a0000000-0000-4000-8000-00000000000a";
const TABLES = {
  ai_agents: [{ id: SUPERVISOR_A, tenant_id: TENANT_A, name: "lead" }],
  agent_supervisors: [
    {
      tenant_id: TENANT_A,
      supervisor_agent_id: SUPERVISOR_A,
      child_agent_id: CHILD_A,
      enabled: true,
      priority: 1,
      routing_hint: null,
      child: { id: CHILD_A, tenant_id: TENANT_A, name: "child" },
    },
  ],
};

Deno.test(
  "supervisor uses the parent goal for invalid model sub-goals",
  async () => {
    using time = new FakeTime();
    void time;

    const cases: Array<[unknown, unknown]> = [
      [undefined, "parent goal"],
      [null, "parent goal"],
      ["  ", "parent goal"],
      ["specific child goal", "specific child goal"],
      ["", "parent goal"],
      [7, "parent goal"],
      [false, "parent goal"],
      [{ bad: true }, "parent goal"],
      [["legacy"], "parent goal"],
    ];
    for (const [subGoal, expected] of cases) {
      const result = await callRunFunction(
        new URL("./index.ts", import.meta.url),
        TABLES,
        {
          token: TOKEN_A,
          body: {
            supervisor_agent_id: SUPERVISOR_A,
            tenant_id: TENANT_A,
            goal: "parent goal",
          },
        },
        () =>
          Response.json({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    delegations: [{ agent_id: CHILD_A, sub_goal: subGoal }],
                  }),
                },
              },
            ],
          }),
      );

      assertEquals(result.status, 200);
      assertObjectMatch(result.started[0], {
        agent_id: CHILD_A,
        goal: expected,
      });
    }
  },
);

Deno.test("supervisor errors use the shared message extractor", async () => {
  using time = new FakeTime();
  void time;

  const cases: Array<[unknown, string]> = [
    [new Error("boom"), "boom"],
    ["text", "text"],
    [null, "Unknown error"],
    [undefined, "Unknown error"],
    [{ message: 42 }, "Unknown error"],
    [{ message: "" }, ""],
    [{ message: null }, "Unknown error"],
  ];
  for (const [thrown, expected] of cases) {
    const result = await callRunFunction(
      new URL("./index.ts", import.meta.url),
      TABLES,
      {
        token: TOKEN_A,
        body: {
          supervisor_agent_id: SUPERVISOR_A,
          tenant_id: TENANT_A,
          goal: "plan",
        },
      },
      () => {
        throw thrown;
      },
    );

    assertEquals(result.status, 500);
    assertEquals(result.reply, { error: expected });
    assertEquals(result.started, []);
  }
});

Deno.test(
  "supervisor finishes the parent when routing contains no valid entries",
  async () => {
    using time = new FakeTime();
    void time;

    for (const routing of [
      null,
      {},
      { delegations: null },
      { delegations: [null] },
      {
        delegations: [
          42,
          "bad",
          {},
          { agent_id: 42 },
          { agent_id: "not-a-uuid" },
        ],
      },
    ]) {
      const result = await callRunFunction(
        new URL("./index.ts", import.meta.url),
        TABLES,
        {
          token: TOKEN_A,
          body: {
            supervisor_agent_id: SUPERVISOR_A,
            tenant_id: TENANT_A,
            goal: "parent goal",
          },
        },
        () =>
          Response.json({
            choices: [{ message: { content: JSON.stringify(routing) } }],
          }),
      );

      assertEquals(result.status, 200);
      assertEquals(result.started, []);
      assertEquals(result.reply, { ok: false, error: "no delegation chosen" });
      assertEquals(result.writes.at(-1)?.slice(0, 2), ["PATCH", "agent_runs"]);
      assertObjectMatch(result.writes.at(-1)?.[2], {
        status: "failed",
        error_message: "router returned no delegations",
      });
    }
  },
);

Deno.test(
  "supervisor dispatches valid entries from mixed routing output",
  async () => {
    using time = new FakeTime();
    void time;

    const result = await callRunFunction(
      new URL("./index.ts", import.meta.url),
      TABLES,
      {
        token: TOKEN_A,
        body: {
          supervisor_agent_id: SUPERVISOR_A,
          tenant_id: TENANT_A,
          goal: "parent goal",
        },
      },
      () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  delegations: [
                    null,
                    { agent_id: 42 },
                    { agent_id: CHILD_A, sub_goal: "child goal" },
                    false,
                  ],
                }),
              },
            },
          ],
        }),
    );

    assertEquals(result.status, 200);
    assertEquals(result.started.length, 1);
    assertObjectMatch(result.started[0], {
      agent_id: CHILD_A,
      goal: "child goal",
      tenant_id: TENANT_A,
    });
    assertEquals(result.writes.at(-1)?.slice(0, 2), ["PATCH", "agent_runs"]);
    assertObjectMatch(result.writes.at(-1)?.[2], { status: "completed" });
  },
);
