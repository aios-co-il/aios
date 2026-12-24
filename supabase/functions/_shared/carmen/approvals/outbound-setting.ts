/** The switch's column of an org's tenant_agent_approval_settings row. */
export interface OutboundApprovalRow {
  outbound_requires_approval: boolean;
}

/** The own-Claude switch's column of the same row. */
export interface OwnClaudeApprovalRow {
  own_claude_requires_approval: boolean;
}

/**
 * Whether WhatsApp messages a member's own Claude starts wait for approval. No row
 * means yes.
 */
export function ownClaudeApprovalRequired(
  row: OwnClaudeApprovalRow | null | undefined,
): boolean {
  return row?.own_claude_requires_approval ?? true;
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
