import { assertEquals } from "jsr:@std/assert@1";
import { subagentOutput } from "./subagent-output.ts";

Deno.test(
  "reporting preserves empty final output and last nonblank assistant",
  () => {
    assertEquals(
      subagentOutput({
        final_output: "",
        conversation_history: [{ role: "assistant", content: "earlier" }],
        error: "failure",
        total_tool_calls: 7,
      }),
      { output: "", error: "failure", total_tool_calls: 7 },
    );
    assertEquals(
      subagentOutput({
        conversation_history: [
          null,
          { role: "assistant", content: "answer", extra: true },
          { role: "assistant", content: " " },
        ],
      }).output,
      "answer",
    );
  },
);
