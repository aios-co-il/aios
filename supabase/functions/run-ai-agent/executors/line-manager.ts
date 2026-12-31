import type { ToolExecutionContext } from "../tool-context.ts";

/**
 * Why this caller may not open or link a WhatsApp line, or null. Whoever holds a
 * scan link connects their phone to the org, so only the people who manage the
 * org's lines get one; manage-manus-wa cannot check it, as Carmen calls it with
 * the service key. A row a manager approved counts as theirs.
 */
export function lineManagerRefusal({
  isManagerRole,
  isTeamManager,
  approval,
}: Pick<ToolExecutionContext, "isManagerRole" | "isTeamManager" | "approval">):
  string | null {
  return isManagerRole || isTeamManager || approval.outOfBand === true
    ? null
    : "רק בעלים או מנהל של הארגון יכולים לפתוח קו וואטסאפ או לקבל קישור סריקה.";
}
