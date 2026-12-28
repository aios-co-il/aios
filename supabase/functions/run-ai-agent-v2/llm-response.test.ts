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
