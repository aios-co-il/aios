import { describe, it } from "jsr:@std/testing@1/bdd";
import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  firstChoiceMessage,
  isChatCompletionMessage,
  readChatUsage,
} from "./completion-contracts.ts";

describe("completion contracts", () => {
  it("chat completion messages keep provider fields and reject malformed tool calls", () => {
    const message = {
      role: "assistant",
      content: null,
      reasoning_content: "kept",
      tool_calls: [
        {
          id: "c1",
          type: "function",
          function: { name: "a", arguments: "{}" },
        },
      ],
    };
    const data = { choices: [{ message }], usage: { input_tokens: 3 } };
    assertStrictEquals(firstChoiceMessage(data), message);
    assertStrictEquals(isChatCompletionMessage(message), true);
    assertStrictEquals(
      isChatCompletionMessage({ content: "x", tool_calls: null }),
      true,
    );
    assertStrictEquals(isChatCompletionMessage({ tool_calls: {} }), false);
    assertStrictEquals(
      isChatCompletionMessage({ tool_calls: [{ id: "c" }] }),
      false,
    );
    assertStrictEquals(isChatCompletionMessage("text"), false);
    assertStrictEquals(firstChoiceMessage({ choices: [] }), undefined);
    assertStrictEquals(firstChoiceMessage(null), undefined);
    assertEquals(readChatUsage(data), { input: 3, output: 0 });
    assertEquals(
      readChatUsage({
        usage: { prompt_tokens: 0, input_tokens: 9, completion_tokens: 4 },
      }),
      { input: 0, output: 4 },
    );
    assertStrictEquals(readChatUsage({}), null);
  });
});
