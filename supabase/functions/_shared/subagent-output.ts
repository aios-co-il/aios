import { z } from "npm:zod@3.25.76";

const outputFields = z
  .object({
    final_output: z.unknown(),
    error: z.unknown(),
    total_tool_calls: z.unknown(),
    conversation_history: z.unknown(),
  })
  .catch(() => {
    console.warn("[subagent] ignored malformed reporting envelope");
    return {};
  });
const assistant = z.object({
  role: z.literal("assistant"),
  content: z.string().refine((text) => text.trim().length > 0),
});

/** Read reporting fields without rewriting the stored checkpoint. */
export function subagentOutput(value: unknown) {
  const result = outputFields.parse(value);
  let output: string | undefined;
  if (typeof result.final_output === "string") {
    output = result.final_output;
  } else if (Array.isArray(result.conversation_history)) {
    for (const row of [...result.conversation_history].reverse()) {
      const parsed = assistant.safeParse(row);
      if (parsed.success) {
        output = parsed.data.content;
        break;
      }
    }
  }
  return {
    output,
    error: typeof result.error === "string" ? result.error : null,
    total_tool_calls:
      typeof result.total_tool_calls === "number"
        ? result.total_tool_calls
        : undefined,
  };
}
