import {
  assertEquals,
  assertStrictEquals,
  assertThrows,
} from "jsr:@std/assert@1";
import { readChatCompletion } from "./llm-response.ts";

Deno.test(
  "model boundary retains valid original messages and opaque metadata",
  () => {
    const tool = JSON.parse(
      '{"id":"call","function":{"name":"tool","arguments":"{}"},"__proto__":{"private":true},"extra_content":{"vendor":"signature"}}',
    );
    const message = { content: null, tool_calls: [tool] };
    const result = readChatCompletion({
      choices: [{ message }, 42],
      usage: null,
    });

    assertStrictEquals(result.message, message);
    assertStrictEquals(result.message?.tool_calls?.[0], tool);
    assertEquals(
      Object.hasOwn(result.message?.tool_calls?.[0] ?? {}, "__proto__"),
      true,
    );
    assertEquals(result.usage, {});
  },
);

Deno.test(
  "model boundary accepts legitimate absent and nullable fields",
  () => {
    for (const input of [
      {},
      { choices: null, usage: null },
      { choices: [null] },
      {
        choices: [{ message: { content: "answer", tool_calls: null } }],
        usage: { prompt_tokens: null },
      },
    ]) {
      readChatCompletion(input);
    }
  },
);

Deno.test(
  "model boundary rejects malformed consumed fields without logging contents",
  () => {
    const logs: Array<Array<unknown>> = [];
    const original = console.warn;
    console.warn = (...args: Array<unknown>) => logs.push(args);

    try {
      for (const input of [
        null,
        { choices: "private" },
        { usage: { prompt_tokens: "private" } },
        { choices: [{ message: { content: { secret: "private" } } }] },
        {
          choices: [
            { message: { tool_calls: [{ function: { arguments: 42 } }] } },
          ],
        },
      ]) {
        assertThrows(
          () => readChatCompletion(input),
          Error,
          "Malformed model response",
        );
      }

      assertEquals(logs.length, 5);
      assertEquals(JSON.stringify(logs).includes("private"), false);
    } finally {
      console.warn = original;
    }
  },
);
