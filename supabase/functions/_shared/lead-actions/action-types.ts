// The automation actions that change a lead's own CRM record (tags, agency).
// Dependency-free so the frontend can import it too.

export const LEAD_ACTION_TYPES = ["add_lead_tag", "assign_agency"] as const;

export type LeadActionType = (typeof LEAD_ACTION_TYPES)[number];

/** Whether an automation action type is one of the lead actions. */
export function isLeadAction(
  actionType: string | null | undefined,
): actionType is LeadActionType {
  return LEAD_ACTION_TYPES.some((t) => t === actionType);
}
