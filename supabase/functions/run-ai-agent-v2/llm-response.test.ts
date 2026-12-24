import { assertEquals } from "jsr:@std/assert@1";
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

Deno.test("readChatCompletion defaults malformed parts", () => {
  const empty = {
    message: { content: null, tool_calls: [] },
    usage: { prompt_tokens: 0, completion_tokens: 0 },
  };

  for (const raw of [null, "x", [], {}, { choices: "x", usage: 5 }]) {
    assertEquals(readChatCompletion(raw), empty);
  }

  assertEquals(
    readChatCompletion({
      choices: [{ message: { content: ["a"], tool_calls: "x" } }],
      usage: { prompt_tokens: "3" },
    }),
    empty,
  );
});

Deno.test(
  "malformed model tool arguments default inside the completion envelope",
  () => {
    const response = readChatCompletion({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [{ function: { name: "t", arguments: { bad: true } } }],
          },
        },
      ],
    });

    assertEquals(response.message.tool_calls[0].function.arguments, "{}");
    assertEquals(response.message.tool_calls[0].function.name, "t");
  },
);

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
        choices: [{ message: { content: null } }],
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
      readChatCompletion({ choices: [null] });
      assertEquals(logs, [
        ["[run-ai-agent-v2] defaulted malformed model first choice"],
      ]);
    } finally {
      console.warn = original;
    }
  },
);
