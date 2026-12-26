import { FakeTime } from "jsr:@std/testing@1/time";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";
import { BASE_TABLES, RUN } from "./recovery-handler.test-fixture.ts";
import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  readToolAction,
  readMcpResult,
  readMcpOAuth,
} from "./tool-contracts.ts";

Deno.test("malformed stored tool actions do not abort reconstruction", () => {
  assertEquals(readToolAction(null), null);
  assertEquals(readToolAction({ tool_name: {} }), null);
  assertEquals(
    readToolAction({ tool_name: "search", tool_input: { query: "hello" } }),
    { tool_name: "search", tool_input: { query: "hello" } },
  );
});

Deno.test("MCP null results preserve the legacy envelope fallback", () => {
  const envelope = { jsonrpc: "2.0", id: 1, result: null };

  assertEquals(readMcpResult(envelope), envelope);
  assertThrows(() => readMcpResult(null));
});

Deno.test(
  "MCP credentials distinguish absence from malformed configuration",
  () => {
    for (const value of [null, undefined, {}]) {
      assertEquals(readMcpOAuth(value), {});
    }
    assertEquals(readMcpOAuth({ bearer: "fixture" }), { bearer: "fixture" });
    for (const value of [
      42,
      [],
      { bearer: 42 },
      { bearer: { private: "secret" } },
    ]) {
      assertThrows(
        () => readMcpOAuth(value),
        Error,
        "Invalid MCP authorization configuration",
      );
    }
  },
);

Deno.test(
  "invalid configured MCP credentials never fall back to anonymous transport",
  async (t) => {
    using time = new FakeTime();
    void time;

    const connectionId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const name = `mcp__${connectionId.replaceAll("-", "")}__read_value`;

    for (const bearer of [42, true, { private: "secret" }, ["secret"]]) {
      await t.step(JSON.stringify(bearer), async () => {
        let transports = 0;
        const result = await callRunFunction(
          new URL("./index.ts", import.meta.url),
          {
            ...BASE_TABLES,
            agent_mcp_connections: [
              {
                id: connectionId,
                name: "remote",
                tenant_id: TENANT_A,
                agent_id: null,
                state: "ready",
                available_tools: [{ name: "read_value" }],
                url: "https://mcp.test/rpc",
                oauth_tokens: { bearer },
              },
            ],
          },
          { token: SERVICE_KEY, body: { run_id: RUN, tenant_id: TENANT_A } },
          (url) => {
            if (url.hostname === "mcp.test") {
              transports++;
              return Response.json({ result: "anonymous" });
            }
            return Response.json({
              choices: [
                {
                  message: {
                    content: null,
                    tool_calls: [
                      {
                        id: "call",
                        type: "function",
                        function: { name, arguments: "{}" },
                      },
                    ],
                  },
                },
              ],
            });
          },
        );

        assertEquals(transports, 0);
        const row = result.writes.find(
          ([, table]) => table === "agent_action_log",
        )?.[2];
        assert(row !== null && typeof row === "object" && "observation" in row);
        assertEquals(row.observation, {
          ok: false,
          error: "Invalid MCP authorization configuration",
        });
      });
    }
  },
);
