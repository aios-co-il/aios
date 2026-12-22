import { assertEquals } from "jsr:@std/assert@1";
import { readAgentExecution } from "./checkpoint-fields.ts";
import { normalizeCheckpoint } from "./checkpoint.ts";

Deno.test(
  "resume checkpoint keeps valid messages and rejects malformed log arrays as a unit",
  () => {
    const checkpoint = normalizeCheckpoint({
      conversation_history: [
        { role: "assistant", content: "keep", extra: true },
        { role: "alien", content: "skip" },
        null,
      ],
      tool_log: [{ tool: "valid", args: {} }, null],
      total_tool_calls: -1,
      extension: "discard",
    });

    assertEquals(checkpoint.conversation_history, [
      { role: "assistant", content: "keep" },
    ]);
    assertEquals(checkpoint.tool_log, []);
    assertEquals(checkpoint.total_tool_calls, undefined);
    assertEquals(Object.hasOwn(checkpoint, "extension"), false);
  },
);

Deno.test("checkpoint keeps a nullable phone pin unchanged", () => {
  assertEquals(
    normalizeCheckpoint({ notify: { surface: "whatsapp", phone_number: null } })
      .notify?.phone_number,
    null,
  );
});

Deno.test(
  "malformed WhatsApp targets retain surface so origin checks refuse them",
  () => {
    assertEquals(
      normalizeCheckpoint({ notify: { surface: "whatsapp" } }).notify?.surface,
      "whatsapp",
    );
    assertEquals(
      normalizeCheckpoint({ notify: { surface: "whatsapp" } }).notify?.chat_id,
      "",
    );
  },
);

Deno.test(
  "executor responses receive the same checkpoint field validation",
  () => {
    assertEquals(
      readAgentExecution({ output: 42, tools_used: "bad", tool_log: [] }),
      { output: "", tools_used: [], tool_log: [] },
    );
  },
);
