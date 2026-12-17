import { readTaskCheckpoint, readAgentExecution } from "./checkpoint-fields.ts";
import type { TaskCheckpoint } from "./task-run.ts";

/** Normalize persisted checkpoint fields before resuming; keep malformed WhatsApp targets on their refusal path. */
export function normalizeCheckpoint(value: unknown): TaskCheckpoint {
  const checkpoint = readTaskCheckpoint(value);
  if (value && typeof value === "object") {
    const history =
      "conversation_history" in value ? value.conversation_history : undefined;
    const tools = "tool_log" in value ? value.tool_log : undefined;
    if (
      (Array.isArray(history) &&
        history.length !== checkpoint.conversation_history.length) ||
      (Array.isArray(tools) && tools.length !== checkpoint.tool_log.length)
    ) {
      console.warn("[run-agent-task] normalized malformed checkpoint entries");
    }
  }
  const target = checkpoint.notify;
  return {
    ...checkpoint,
    notify: target
      ? {
          ...target,
          chat_id: target.chat_id ?? "",
          tenant_id: target.tenant_id ?? "",
          connection_user_id: target.connection_user_id ?? null,
          phone_number: target.phone_number ?? undefined,
        }
      : undefined,
  };
}

/** Normalize the successful executor response before appending its checkpoint. */
export function normalizeExecution(value: unknown) {
  return readAgentExecution(value);
}
