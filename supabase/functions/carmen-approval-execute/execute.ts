import type { ApprovalRun } from "./run.ts";
import { TOOL_HANDLERS } from "./tools/handlers.ts";
import { runDirectTool, runRoutedTool } from "./tools/routes.ts";

/** Runs a claimed row: a tool this function handles, a direct agent call, or a routed tool. */
export async function executeApproval(run: ApprovalRun): Promise<Response> {
  const { row } = run;
  const handler = Object.hasOwn(TOOL_HANDLERS, row.tool_name ?? "")
    ? TOOL_HANDLERS[row.tool_name ?? ""]
    : undefined;
  if (handler) {
    return await handler(run);
  }
  if (row.action_type === "agent_direct_tool") {
    return await runDirectTool(run);
  }
  return await runRoutedTool(run);
}
