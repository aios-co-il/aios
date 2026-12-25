import { FakeTime } from "jsr:@std/testing@1/time";
import {
  callRunFunction,
  SERVICE_KEY,
  TENANT_A,
} from "../_shared/agent-runs/run-wrapper.test-fixture.ts";
import { BASE_TABLES, RUN } from "./recovery-handler.test-fixture.ts";
import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { readChatCompletion } from "./llm-response.ts";

Deno.test("readChatCompletion reads the first message and usage", () => {
  const call = {
    id: "c1",
    type: "function" as const,
    function: { name: "t", arguments: "{}" },
    extra_content: { google: { thought_signature: "keep-signature" } },
  };

  assertEquals(
    readChatCompletion({
      choices: [{ message: { content: "hi", tool_calls: [call] } }],
      usage: { prompt_tokens: 3, completion_tokens: 4 },
    }),
    {
      message: { content: "hi", tool_calls: [call] },
      usage: { prompt_tokens: 3, completion_tokens: 4 },
    },
  );
});

Deno.test(
  "unusable responses and malformed action payloads are rejected",
  () => {
    for (const raw of [
      null,
      "x",
      [],
      {},
      { choices: "x", usage: 5 },
      { choices: [{ message: { content: 42 } }] },
      { choices: [{ message: { content: "text", tool_calls: "x" } }] },
      {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                { function: { name: "t", arguments: { bad: true } } },
              ],
            },
          },
        ],
      },
    ]) {
      assertThrows(
        () => readChatCompletion(raw),
        Error,
        "Malformed model response",
      );
    }
  },
);

Deno.test("non-action fields recover when usable text or calls remain", () => {
  const call = { function: { name: "t", arguments: "{}" } };
  const result = readChatCompletion({
    choices: [{ message: { content: 42, tool_calls: [call] } }],
    usage: { prompt_tokens: "3" },
  });

  assertEquals(result.message.content, null);
  assertEquals(result.message.tool_calls[0].function, call.function);
  assertEquals(result.usage, { prompt_tokens: 0, completion_tokens: 0 });
  assertEquals(
    readChatCompletion({
      choices: [{ message: { content: "answer" } }],
      usage: 5,
    }).message.content,
    "answer",
  );
});

Deno.test(
  "model recovery retains opaque extension keys at each consumed level",
  () => {
    const message = JSON.parse(
      '{"content":null,"__proto__":{"message":true},"tool_calls":[{"id":"call","type":"function","__proto__":{"tool":true},"function":{"name":"tool","arguments":"{}","__proto__":{"function":true}},"extra_content":{"vendor":"signature","__proto__":{"signature":"keep"}}}]}',
    );
    const result = readChatCompletion({ choices: [{ message }], usage: null });

    assertEquals(result.message, message);
  },
);

Deno.test(
  "legitimate optional and nullable provider fields default without warnings",
  () => {
    const logs: Array<Array<unknown>> = [];
    const original = console.warn;
    console.warn = (...args: Array<unknown>) => logs.push(args);

    try {
      readChatCompletion({
        choices: [{ message: { content: "answer", tool_calls: null } }],
        usage: null,
      });
      readChatCompletion({
        choices: [
          {
            message: {
              content: null,
              tool_calls: [{ function: { name: "t", arguments: null } }],
            },
          },
        ],
        usage: { prompt_tokens: null },
      });
      assertEquals(logs, []);
    } finally {
      console.warn = original;
    }
  },
);

Deno.test(
  "malformed first choices log recovery without provider contents",
  () => {
    const logs: Array<Array<unknown>> = [];
    const original = console.warn;
    console.warn = (...args: Array<unknown>) => logs.push(args);

    try {
      assertThrows(
        () => readChatCompletion({ choices: [null] }),
        Error,
        "Malformed model response",
      );
      assertEquals(logs, [
        ["[run-ai-agent-v2] defaulted malformed model first choice"],
        ["[run-ai-agent-v2] rejected unusable model response"],
      ]);
    } finally {
      console.warn = original;
    }
  },
);

Deno.test(
  "unusable or malformed actionable replies never complete or execute a run",
  async (t) => {
    using time = new FakeTime();
    void time;

    const invalid: Array<unknown> = [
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
                return Response.json(reply);
              },
            );

            assertEquals(result.status, 500);
            assertEquals(result.reply, { error: "Malformed model response" });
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
