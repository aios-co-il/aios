import type { DbClient } from "../../supabase-clients.ts";

/** The switch's column of an org's tenant_agent_approval_settings row. */
export interface OutboundApprovalRow {
  outbound_requires_approval: boolean;
}

/**
 * Whether the org's agent waits for approval before a WhatsApp send or a lead
 * status change. No row means yes: orgs that existed when the switch was added
 * have a row with it off, so only an org created later starts without one.
 */
export function outboundApprovalRequired(
  row: OutboundApprovalRow | null | undefined,
): boolean {
  return row?.outbound_requires_approval ?? true;
}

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
