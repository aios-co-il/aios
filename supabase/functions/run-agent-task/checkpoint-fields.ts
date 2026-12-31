// Zod readers for the agent_tasks.result jsonb checkpoint (written by
// run-agent-task, spawnSubagent and run-ai-agent's task creation).
import { OWN_PHONE } from "../_shared/claude-byo/reminder-proof.ts";
import { z } from "npm:zod@3.25.76";
import type { Tables } from "../_shared/database.types.ts";
import { pulseReportJobSchema } from "./pulse-report/types.ts";

const optionalText = z
  .string()
  .optional()
  .catch(() => checkpointDefault(undefined));

const historyMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system", "tool"]),
  content: z.string(),
});

// Tools register their own argument/result contracts at runtime. Recovery only
// needs the tool name; leave opaque payloads for each tool to interpret.
const checkpointToolSchema = z.object({
  tool: z.string(),
  args: z.unknown(),
  result: z.unknown(),
});

const notifyFieldsSchema = z.object({
  surface: z.string().optional(),
  chat_id: z.string().nullish(),
  tenant_id: z.string().nullish(),
  automation_id: z.string().nullish(),
  connection_user_id: z.string().nullish(),
  phone_number: z.string().nullish(),
  proof: z.string().optional(),
  is_group: z
    .boolean()
    .nullish()
    .transform((value) => value ?? false),
});

const notifyEnvelopeSchema = z.unknown().transform((value) => {
  const parsed = notifyFieldsSchema.safeParse(value);

  if (parsed.success) {
    return parsed.data;
  }

  console.warn(
    "[run-agent-task] refused malformed notification routing fields",
    parsed.error.issues.map((issue) => issue.path.join(".")),
  );

  // Keep the reminder's route, but remove its destination and proof so the route's
  // own guard refuses it instead of the task running as AI work.
  if (
    value &&
    typeof value === "object" &&
    "surface" in value &&
    ["whatsapp", "own_claude", OWN_PHONE].includes(String(value.surface))
  ) {
    return notifyFieldsSchema.parse({ surface: value.surface });
  }

  return undefined;
});

const checkpointSchema = z
  .object({
    final_output: optionalText,
    last_output: optionalText,
    error: optionalText,
    last_error: optionalText,
    conversation_history: z
      .array(z.unknown())
      .catch(() => checkpointDefault([]))
      .transform((rows) =>
        rows.flatMap((row) => {
          const p = historyMessageSchema.safeParse(row);

          return p.success ? [p.data] : [];
        }),
      ),
    total_tool_calls: z
      .number()
      .nonnegative()
      .optional()
      .catch(() => checkpointDefault(undefined)),
    tool_log: z.array(checkpointToolSchema).catch(() => checkpointDefault([])),
    run_count: z
      .number()
      .optional()
      .catch(() => checkpointDefault(undefined)),
    execution_time_ms: z
      .number()
      .optional()
      .catch(() => checkpointDefault(undefined)),
    notify: notifyEnvelopeSchema.nullish(),
    reminder_delivery: z
      .object({ message: z.string() })
      .optional()
      .catch(() => checkpointDefault(undefined)),
    // Malformed: nobody on the job, so the task fails instead of running as AI work.
    pulse_report: pulseReportJobSchema
      .optional()
      .catch(() =>
        checkpointDefault({ campaigner_ids: [], whole_org_ids: [] }),
      ),
  })
  .catch(() => checkpointDefault({ conversation_history: [], tool_log: [] }));

export type TaskCheckpoint = ReturnType<typeof readTaskCheckpoint>;

/** Known task checkpoint fields, validated before resume or reporting. */
export function readTaskCheckpoint(
  value: Tables<"agent_tasks">["result"] | undefined,
) {
  const parsed = checkpointSchema.parse(value);
  const log =
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? value.tool_log
      : undefined;

  return { ...parsed, tool_log: retainedToolLog(log, parsed.tool_log) };
}

const agentExecutionSchema = z.object({
  output: z.string().catch(() => {
    console.warn("[run-agent-task] defaulted malformed executor output");
    return "";
  }),
  tools_used: z.array(z.string()).catch(() => {
    console.warn("[run-agent-task] defaulted malformed executor tools_used");
    return [];
  }),
  tool_log: z.array(checkpointToolSchema).catch(() => {
    console.warn("[run-agent-task] defaulted malformed executor tool_log");
    return [];
  }),
});

/** The run-ai-agent response consumed when advancing a task checkpoint. */
export function readAgentExecution(
  value: Tables<"agent_tasks">["result"] | undefined,
) {
  const parsed = agentExecutionSchema.parse(value);
  const log =
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? value.tool_log
      : undefined;

  return { ...parsed, tool_log: retainedToolLog(log, parsed.tool_log) };
}

/** Keep decoded opaque values intact after the existing tool-log validation. */
function retainedToolLog(
  raw: Tables<"agent_tasks">["result"] | undefined,
  parsed: Array<z.infer<typeof checkpointToolSchema>>,
) {
  if (!Array.isArray(raw) || raw.length !== parsed.length) {
    return [];
  }

  return raw.flatMap((entry, index) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return [];
    }

    return [
      {
        tool: parsed[index].tool,
        ...("args" in entry ? { args: entry.args } : {}),
        ...("result" in entry ? { result: entry.result } : {}),
      },
    ];
  });
}

/** Record rejected stored fields without logging private checkpoint contents. */
function checkpointDefault<Value>(value: Value): Value {
  console.warn("[run-agent-task] defaulted malformed checkpoint field");
  return value;
}
