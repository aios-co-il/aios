// The org's "send only with approval" switch (tenant_agent_approval_settings):
// when it is on, what the org's agent would send out or change on a lead's status
// waits in agent_approval_queue. An approved row runs through
// carmen-approval-execute and run-ai-agent's execute_approved.
import { loadOutboundApprovalRequired } from "../../_shared/carmen/approvals/load-outbound-setting.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { describeOutboundAction, waitsForOrgApproval } from "./actions.ts";
import { queueOrgApproval } from "./queue.ts";

/**
 * The agent's answer when this call waits for approval (or cannot run at all),
 * or null when it runs now. Direct callers (surface agent_direct: Lilo, coding
 * agents and approved rows) keep their own rules in direct-tools/.
 */
export async function orgApprovalAnswer(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): Promise<Record<string, unknown> | null> {
  if (
    context.surface === "agent_direct" ||
    !waitsForOrgApproval(context.name, args) ||
    !(await loadOutboundApprovalRequired(context.supabase, context.tenantId))
  ) {
    return null;
  }

  const action = await describeOutboundAction(args, context);
  if ("error" in action) {
    return { success: false, error: action.error };
  }
  return await queueOrgApproval(action, context);
}
