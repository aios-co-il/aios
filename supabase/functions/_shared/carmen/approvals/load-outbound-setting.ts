import type { DbClient } from "../../supabase-clients.ts";
import {
  followUpApprovalRequired,
  outboundApprovalRequired,
  ownClaudeApprovalRequired,
} from "./outbound-setting.ts";

/** Reads the org's switch; a failed read throws, so nothing is sent unapproved. */
export async function loadOutboundApprovalRequired(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("tenant_agent_approval_settings")
    .select("outbound_requires_approval")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return outboundApprovalRequired(data);
}

/** Reads the org's own-Claude switch; a failed read throws, so nothing is sent unapproved. */
export async function loadOwnClaudeApprovalRequired(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("tenant_agent_approval_settings")
    .select("own_claude_requires_approval")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return ownClaudeApprovalRequired(data);
}

/** Reads the org's follow-up switch; a failed read throws, so nothing is sent unapproved. */
export async function loadFollowUpApprovalRequired(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("tenant_agent_approval_settings")
    .select("follow_ups_require_approval")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return followUpApprovalRequired(data);
}
