import { assertEquals } from "jsr:@std/assert@1";
import { subagentOutput } from "./output.ts";

Deno.test(
  "malformed reporting fields log recovery without stored contents",
  () => {
    const logs: Array<Array<unknown>> = [];
    const original = console.warn;
    console.warn = (...args: Array<unknown>) => logs.push(args);

    try {
      assertEquals(
        subagentOutput({
          final_output: { private: "secret" },
          error: 42,
          total_tool_calls: "secret",
          conversation_history: {},
        }),
        { output: undefined, error: null, total_tool_calls: undefined },
      );
      assertEquals(logs.length, 4);
      assertEquals(JSON.stringify(logs).includes("secret"), false);
    } finally {
      console.warn = original;
    }
  },
);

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

Deno.test(
  "absent checkpoints report defaults quietly while malformed envelopes warn",
  () => {
    const logs: Array<Array<unknown>> = [];
    const original = console.warn;
    console.warn = (...args: Array<unknown>) => logs.push(args);

    try {
      for (const value of [null, undefined]) {
        assertEquals(subagentOutput(value), {
          output: undefined,
          error: null,
          total_tool_calls: undefined,
        });
      }
      assertEquals(logs, []);
      assertEquals(subagentOutput("malformed"), {
        output: undefined,
        error: null,
        total_tool_calls: undefined,
      });
      assertEquals(logs, [["[subagent] ignored malformed reporting envelope"]]);
    } finally {
      console.warn = original;
    }
  },
);
