import { describe, it } from "jsr:@std/testing@1/bdd";
import { assertEquals } from "jsr:@std/assert@1";
import {
  readConversationTurns,
  readHistoryMessages,
} from "./conversation-history.ts";

describe("conversation history", () => {
  it("conversation turns keep user/assistant entries and stringify content", () => {
    assertEquals(
      readConversationTurns([
        { role: "user", content: "hi" },
        { role: "system", content: "x" },
        null,
        { role: "assistant", content: 5 },
        { role: "assistant" },
      ]),
      [
        { role: "user", content: "hi" },
        { role: "assistant", content: "5" },
        { role: "assistant", content: "" },
      ],
    );
    assertEquals(readConversationTurns({ role: "user" }), []);
  });

  it("history messages keep user/assistant content as stored", () => {
    assertEquals(
      readHistoryMessages([
        { role: "user", content: [{ type: "text", text: "hi" }], extra: 1 },
        { role: "tool", content: "x" },
        ["user", "hi"],
        { role: "assistant", content: "ok" },
      ]),
      [
        { role: "user", content: [{ type: "text", text: "hi" }] },
        { role: "assistant", content: "ok" },
      ],
    );
  });
});
