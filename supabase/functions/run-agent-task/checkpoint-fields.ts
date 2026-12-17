// Zod readers for the agent_tasks.result jsonb checkpoint (written by
// run-agent-task, spawnSubagent and run-ai-agent's task creation).
import { z } from "npm:zod@3.25.76";
import { toolPayloadSchema } from "./tool-payload.ts";

const optionalText = z.string().optional().catch(undefined);
const historyMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system", "tool"]),
  content: z.string(),
});
const checkpointToolSchema = z.object({
  tool: z.string(),
  args: toolPayloadSchema.optional(),
  result: toolPayloadSchema.optional(),
});
const notifyEnvelopeSchema = z
  .object({
    surface: z.string().optional().catch(undefined),
    chat_id: z.string().optional().catch(undefined),
    tenant_id: z.string().optional().catch(undefined),
    automation_id: z.string().nullish().catch(null),
    connection_user_id: z.string().nullish().catch(null),
    phone_number: z.string().nullish().catch(null),
    is_group: z.boolean().catch(false),
  })
  .catch({ is_group: false });
const checkpointSchema = z
  .object({
    final_output: optionalText,
    last_output: optionalText,
    error: optionalText,
    last_error: optionalText,
    conversation_history: z
      .array(z.unknown())
      .catch([])
      .transform((rows) =>
        rows.flatMap((row) => {
          const p = historyMessageSchema.safeParse(row);
          return p.success ? [p.data] : [];
        }),
      ),
    total_tool_calls: z.number().nonnegative().optional().catch(undefined),
    tool_log: z.array(checkpointToolSchema).catch([]),
    run_count: z.number().optional().catch(undefined),
    execution_time_ms: z.number().optional().catch(undefined),
    notify: notifyEnvelopeSchema.nullish().catch(null),
    reminder_delivery: z
      .object({ message: z.string() })
      .optional()
      .catch(undefined),
  })
  .catch({ conversation_history: [], tool_log: [] });

export type TaskCheckpoint = z.infer<typeof checkpointSchema>;

/** Known task checkpoint fields, validated before resume or reporting. */
export function readTaskCheckpoint(value: unknown): TaskCheckpoint {
  return checkpointSchema.parse(value);
}

const agentExecutionSchema = z.object({
  output: z.string().catch(""),
  tools_used: z.array(z.string()).catch([]),
  tool_log: z.array(checkpointToolSchema).catch([]),
});

/** The run-ai-agent response consumed when advancing a task checkpoint. */
export function readAgentExecution(value: unknown) {
  return agentExecutionSchema.parse(value);
}
