export const STAGE_HAS_ACTIVE_LEADS_ERROR =
  "לא ניתן למחוק שלב שיש בו לידים פעילים. יש להעביר אותם לשלב אחר לפני המחיקה.";

/** Formats a pipeline stage delete error into a user-facing Hebrew message. */
export function formatDeleteStageError(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23503"
  ) {
    return STAGE_HAS_ACTIVE_LEADS_ERROR;
  }

  const message = error instanceof Error ? error.message : String(error);
  return "שגיאה במחיקת שלב: " + message;
}
