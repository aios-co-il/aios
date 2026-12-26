import { FakeTime } from "jsr:@std/testing@1/time";
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";
import { BASE_TABLES, RUN } from "./recovery-handler.test-fixture.ts";

Deno.test(
  "unusable or malformed actionable replies never complete or execute a run",
  async (t) => {
    using time = new FakeTime();
    void time;

    const invalid: Array<unknown> = [
      new Response("{private broken"),
      new Response(""),
      null,
      {},
      { choices: [null] },
      { choices: [{ message: null }] },
      { choices: [{ message: { content: 42 } }] },
      {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                { function: { name: "do_work", arguments: "{broken" } },
              ],
            },
          },
        ],
      },
      {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [{ function: { name: "do_work", arguments: "" } }],
            },
          },
        ],
      },
      {
        choices: [
          { message: { content: "seems final", tool_calls: "private" } },
        ],
      },
      {
        choices: [
          {
            message: {
              content: "seems final",
              tool_calls: [
                { function: { name: "do_work", arguments: { private: true } } },
              ],
            },
          },
        ],
      },
    ];

    for (const requires_approval of [false, true]) {
      for (const [index, reply] of invalid.entries()) {
        await t.step(
          `reply ${index}, approval ${requires_approval}`,
          async () => {
            let executions = 0;
            const result = await callRunFunction(
              new URL("./index.ts", import.meta.url),
              {
                ...BASE_TABLES,
                agent_tools: [
                  {
                    id: "tool",
                    tenant_id: TENANT_A,
                    name: "do_work",
                    display_name: "work",
                    description: null,
                    input_schema: null,
                    handler_kind: "edge",
                    handler_ref: "worker",
                    requires_approval,
                    enabled: true,
                  },
                ],
              },
              {
                token: SERVICE_KEY,
                body: { run_id: RUN, tenant_id: TENANT_A },
              },
              (url) => {
                if (url.pathname.endsWith("/worker")) {
                  executions++;
                  return Response.json({ ok: true });
                }
                return reply instanceof Response
                  ? reply.clone()
                  : Response.json(reply);
              },
            );

            assertEquals(result.status, 500);
            assertEquals(result.reply, { error: "Malformed model response" });
            const lastWrite = result.writes.at(-1);
            assert(lastWrite !== undefined);
            const [method, table, row] = lastWrite;
            assertEquals([method, table], ["PATCH", "agent_runs"]);
            assert(
              row !== null &&
                typeof row === "object" &&
                "status" in row &&
                "error_message" in row &&
                "completed_at" in row,
            );
            assertEquals(row.status, "failed");
            assertEquals(row.error_message, "Malformed model response");
            assertEquals(typeof row.completed_at, "string");
            assertEquals(executions, 0);
            assertEquals(
              result.writes.filter(([, table]) => table !== "agent_runs"),
              [],
            );
            assertEquals(
              result.writes.some(
                ([, table, row]) =>
                  table === "agent_runs" &&
                  row !== null &&
                  typeof row === "object" &&
                  "status" in row &&
                  row.status === "completed",
              ),
              false,
            );
          },
        );
      }
    }
  },
);
