import { z } from "npm:zod@3.25.76";

const assistant = z.object({
  role: z.literal("assistant"),
  content: z.string().refine((text) => text.trim().length > 0),
});

/** Read reporting fields without rewriting the stored checkpoint. */
export function subagentOutput(value: unknown) {
  const result =
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  const finalOutput =
    "final_output" in result ? result.final_output : undefined;
  const history =
    "conversation_history" in result ? result.conversation_history : undefined;
  const error = "error" in result ? result.error : undefined;
  const toolCalls =
    "total_tool_calls" in result ? result.total_tool_calls : undefined;
  const previous = (Array.isArray(history) ? history : []).findLast(
    (row) => assistant.safeParse(row).success,
  );
  const parsed = assistant.safeParse(previous);

  return {
    output:
      typeof finalOutput === "string"
        ? finalOutput
        : parsed.success
          ? parsed.data.content
          : undefined,
    error: typeof error === "string" ? error : null,
    total_tool_calls: typeof toolCalls === "number" ? toolCalls : undefined,
  };
}
