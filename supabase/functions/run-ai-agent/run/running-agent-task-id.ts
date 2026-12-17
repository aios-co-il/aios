import type { RunBody } from "./contracts.ts";

export function runningAgentTaskIdFrom(body: RunBody): string | null {
  return typeof body.agent_task_id === "string" && body.agent_task_id.trim()
    ? body.agent_task_id.trim()
    : null;
}
