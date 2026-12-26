import { z } from "npm:zod@3.25.76";

const outputFields = z
  .object({
    final_output: z
      .string()
      .optional()
      .catch(() => reportingDefault(undefined)),
    error: z
      .string()
      .nullish()
      .catch(() => reportingDefault(null)),
    total_tool_calls: z
      .number()
      .optional()
      .catch(() => reportingDefault(undefined)),
    conversation_history: z
      .array(z.unknown())
      .optional()
      .catch(() => reportingDefault(undefined)),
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
  const result = outputFields.parse(value ?? {});
  const previous = result.conversation_history?.findLast(
    (row) => assistant.safeParse(row).success,
  );
  const parsed = assistant.safeParse(previous);

  return {
    output:
      result.final_output ?? (parsed.success ? parsed.data.content : undefined),
    error: result.error ?? null,
    total_tool_calls: result.total_tool_calls,
  };
}

/** Record discarded reporting fields without exposing stored contents. */
function reportingDefault<Value>(value: Value): Value {
  console.warn("[subagent] ignored malformed reporting field");
  return value;
}
