/** What the screen says for each refusal site-editor sends. */
const REFUSALS: Record<string, string> = {
  forbidden: "אין לך הרשאת עריכת האתר בארגון הזה",
  conflict: "מישהו שמר את המסמך הזה בינתיים. טענו מחדש ונסו שוב",
  not_found: "המסמך או הגרסה לא נמצאו",
  invalid: "התוכן לא עובר את הבדיקה. בדקו את השדות המסומנים",
  unauthorized: "צריך להתחבר מחדש",
};

/** The Hebrew message for an error from site-editor. */
export function refusalMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  return REFUSALS[code] ?? "הפעולה נכשלה. נסו שוב";
}
