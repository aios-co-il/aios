const STAGE_GUARD_PATTERN =
  /Cannot (?:delete|modify or deactivate) pipeline stage "(.+)" while (\d+) active lead\(s\) are assigned to it/;

/** Hebrew toast when Postgres blocks stage delete/deactivate with 23503. */
export function formatPipelineStageGuardError(error: unknown): string | null {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    error.code !== "23503"
  ) {
    return null;
  }

  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : error instanceof Error
        ? error.message
        : "";

  const match = STAGE_GUARD_PATTERN.exec(message);
  if (match) {
    const [, stageKey, leadCount] = match;
    return `לא ניתן לשנות את השלב "${stageKey}" — יש בו ${leadCount} לידים פעילים. יש להעביר אותם לשלב אחר לפני כן.`;
  }

  return "לא ניתן לשנות שלב שיש בו לידים פעילים. יש להעביר אותם לשלב אחר לפני כן.";
}

export const STAGE_HAS_ACTIVE_LEADS_ERROR =
  "לא ניתן למחוק שלב שיש בו לידים פעילים. יש להעביר אותם לשלב אחר לפני המחיקה.";

const LEAD_STATUS_VALIDATION_PATTERN =
  /^Lead status "(.+)" is not an active pipeline stage for tenant /;

/** Hebrew toast when Postgres rejects an invalid lead pipeline status (23514). */
export function formatLeadStatusValidationError(error: unknown): string | null {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    error.code !== "23514"
  ) {
    return null;
  }

  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : error instanceof Error
        ? error.message
        : "";

  if (message === "Lead status is required") {
    return "יש לבחור שלב בצנרת הלידים.";
  }

  const match = LEAD_STATUS_VALIDATION_PATTERN.exec(message);
  if (match) {
    return `הסטטוס "${match[1]}" אינו שלב פעיל בצנרת הלידים. בחרו שלב מהרשימה.`;
  }

  return "הסטטוס שנבחר אינו שלב פעיל בצנרת הלידים.";
}

/** Formats a pipeline stage delete error into a user-facing Hebrew message. */
export function formatDeleteStageError(error: unknown): string {
  return (
    formatPipelineStageGuardError(error) ??
    "שגיאה במחיקת שלב: " +
      (error instanceof Error ? error.message : String(error))
  );
}

/** Formats stage update/deactivate errors for the settings UI. */
export function formatUpdateStageError(error: unknown): string {
  return (
    formatPipelineStageGuardError(error) ??
    "שגיאה בעדכון שלב: " +
      (error instanceof Error ? error.message : String(error))
  );
}
