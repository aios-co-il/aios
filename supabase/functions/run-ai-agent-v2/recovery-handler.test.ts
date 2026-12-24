import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";

const RUN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AGENT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

/** Tenant-local resumable run shared by recovery scenarios. */
const BASE_TABLES = {
  agent_runs: [
    {
      id: RUN,
      tenant_id: TENANT_A,
      agent_id: AGENT,
      goal: "work",
      status: "waiting_approval",
      current_step: 0,
      max_steps: 1,
      model: "gpt-4o-mini",
      context: {},
      total_tokens_in: 0,
      total_tokens_out: 0,
    },
  ],
  ai_agents: [
    {
      id: AGENT,
      tenant_id: TENANT_A,
      system_prompt: "system",
      engine: "gpt-4o-mini",
    },
  ],
};

Deno.test(
  "resuming a run skips malformed stored tool actions before the model call",
  async () => {
    using time = new FakeTime();
    void time;

    const calls: Array<unknown> = [];
    const result = await callRunFunction(
      new URL("./index.ts", import.meta.url),
      {
        ...BASE_TABLES,
        agent_action_log: [
          {
            run_id: RUN,
            step_index: 1,
            step_kind: "tool",
            action_details: { tool_name: 42 },
            observation: "bad",
          },
        ],
      },
      { token: SERVICE_KEY, body: { run_id: RUN, tenant_id: TENANT_A } },
      (_url, body) => {
        calls.push(body);

        return Response.json({
          choices: [{ message: { content: "done" } }],
          usage: {},
        });
      },
    );

    assertEquals(result.status, 200);
    const first = calls[0];

    if (!first || typeof first !== "object" || !("messages" in first)) {
      throw new Error("missing model request");
    }

    assertEquals(first.messages, [
      { role: "system", content: "system" },
      { role: "user", content: "work" },
    ]);
  },
);

Deno.test(
  "malformed MCP descriptors are skipped before constructing the model tools",
  async () => {
    using time = new FakeTime();
    void time;

    const calls: Array<unknown> = [];
    const result = await callRunFunction(
      new URL("./index.ts", import.meta.url),
      {
        ...BASE_TABLES,
        agent_mcp_connections: [
          {
            id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            name: "remote",
            tenant_id: TENANT_A,
            agent_id: null,
            state: "ready",
            available_tools: [null, { name: 42 }, { name: "allowed" }],
          },
        ],
      },
      { token: SERVICE_KEY, body: { run_id: RUN, tenant_id: TENANT_A } },
      (_url, body) => {
        calls.push(body);

        return Response.json({
          choices: [{ message: { content: "done" } }],
          usage: {},
        });
      },
    );

    assertEquals(result.status, 200);
    const first = calls[0];

    if (
      !first ||
      typeof first !== "object" ||
      !("tools" in first) ||
      !Array.isArray(first.tools)
    ) {
      throw new Error("missing model tools");
    }

    assertEquals(first.tools.length, 1);
    assertEquals(JSON.stringify(first.tools).includes("allowed"), true);
  },
);

Deno.test(
  "MCP null result envelope remains a tool observation for the next round",
  async () => {
    using time = new FakeTime();
    void time;

    const connectionId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const name = `mcp__${connectionId.replaceAll("-", "")}__read_value`;
    const envelope = { jsonrpc: "2.0", id: 1, result: null };
    const calls: Array<unknown> = [];
    let round = 0;
    const result = await callRunFunction(
      new URL("./index.ts", import.meta.url),
      {
        ...BASE_TABLES,
        agent_runs: BASE_TABLES.agent_runs.map((run) => ({
          ...run,
          max_steps: 2,
        })),
        agent_mcp_connections: [
          {
            id: connectionId,
            name: "remote",
            tenant_id: TENANT_A,
            agent_id: null,
            state: "ready",
            available_tools: [{ name: "read_value" }],
            url: "https://mcp.test/rpc",
            oauth_tokens: { bearer: "fixture" },
          },
        ],
      },
      { token: SERVICE_KEY, body: { run_id: RUN, tenant_id: TENANT_A } },
      (url, body) => {
        if (url.hostname === "mcp.test") {
          return Response.json(envelope);
        }

        calls.push(body);
        const message =
          round++ === 0
            ? {
                content: null,
                tool_calls: [
                  {
                    id: "call",
                    type: "function",
                    function: { name, arguments: "{}" },
                  },
                ],
              }
            : { content: "done" };

        return Response.json({ choices: [{ message }], usage: {} });
      },
    );

    assertEquals(result.status, 200);
    const second = calls[1];

    if (
      !second ||
      typeof second !== "object" ||
      !("messages" in second) ||
      !Array.isArray(second.messages)
    ) {
      throw new Error("missing second model request");
    }

    const observation = second.messages.find(
      (message: unknown) =>
        !!message &&
        typeof message === "object" &&
        "role" in message &&
        message.role === "tool",
    );

    assertEquals(observation, {
      role: "tool",
      tool_call_id: "call",
      content: JSON.stringify(envelope),
    });
  },
);
