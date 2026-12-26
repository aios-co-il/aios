import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { readAgentExecution, readTaskCheckpoint } from "./checkpoint-fields.ts";

Deno.test("checkpoint reads validate named fields independently", () => {
  const result = readTaskCheckpoint({
    final_output: "done",
    total_tool_calls: "3",
    conversation_history: [
      null,
      { role: "assistant", content: "hello" },
      { role: "user", content: { bad: true } },
    ],
  });

  assertEquals(result.final_output, "done");
  assertEquals(result.total_tool_calls, undefined);
  assertEquals(result.conversation_history, [
    { role: "assistant", content: "hello" },
  ]);
});

Deno.test("checkpoint keeps valid notification routing fields", () => {
  const notify = {
    surface: "whatsapp",
    tenant_id: "tenant",
    automation_id: null,
    connection_user_id: "user",
    chat_id: "120363000000000000@g.us",
    phone_number: null,
    is_group: true,
  };

  assertEquals(readTaskCheckpoint({ notify }).notify, notify);
});

Deno.test("checkpoint and executor retain opaque tool payloads", () => {
  const args = { nested: [{ arbitrary: [1, null, true] }] };
  const result = { provider: { output: ["done", { count: 2 }] } };
  const tool = { tool: "runtime_tool", args, result };

  const checkpoint = readTaskCheckpoint({ tool_log: [tool] });
  const execution = readAgentExecution({
    output: "done",
    tools_used: ["runtime_tool"],
    tool_log: [tool],
  });

  for (const entry of [checkpoint.tool_log[0], execution.tool_log[0]]) {
    assertEquals(entry.tool, "runtime_tool");
    assertStrictEquals(entry.args, args);
    assertStrictEquals(entry.result, result);
  }
});
