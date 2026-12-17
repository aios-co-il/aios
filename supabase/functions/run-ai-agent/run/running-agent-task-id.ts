import { asUuidOrNull } from "../../_shared/uuid.ts";
import type { RunInputs } from "./contracts.ts";

/**
 * The agent_tasks row a scheduled run executes. Only run-agent-task sends it,
 * with the service role; a user-supplied id is ignored.
 */
export function runningAgentTaskIdFrom(
  input: Pick<RunInputs, "bodyJson" | "request">,
): string | null {
  if (input.request.authKind !== "service") {
    return null;
  }
  return asUuidOrNull(input.bodyJson.agent_task_id);
}
