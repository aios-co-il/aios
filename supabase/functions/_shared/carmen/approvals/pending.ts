// The pending approval rows a person can answer by code: Carmen's chat picks
// from them ("כן <קוד>") and the approval bundle lists them, so both see the
// same rows and the same codes.
import type { DbClient } from "../../supabase-clients.ts";

/** How many of the tenant's newest open rows a code can name. */
export const PENDING_APPROVALS_LIMIT = 25;

const PENDING_APPROVAL_COLUMNS =
  "id, action_type, title, description, tool_name, tool_input, context, created_at, status, requested_by, expires_at, run_id";

/**
 * The tenant's newest pending rows that have not expired: an expired row can
 * no longer be approved (claimApprovalRow refuses it), so it takes no place
 * in the list. Throws when the read fails.
 */
export async function loadPendingApprovals(
  supabase: Pick<DbClient, "from">,
  tenantId: string,
  now: Date = new Date(),
) {
  const { data, error } = await supabase
    .from("agent_approval_queue")
    .select(PENDING_APPROVAL_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .or(`expires_at.is.null,expires_at.gt."${now.toISOString()}"`)
    .order("created_at", { ascending: false })
    .limit(PENDING_APPROVALS_LIMIT);
  if (error) {
    throw error;
  }

  return data ?? [];
}
