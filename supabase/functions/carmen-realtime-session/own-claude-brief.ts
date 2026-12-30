/**
 * What a call knows of the caller's own Claude (AIOS × Claude): ask_carmen hands the request to it
 * (route-run-to-org-claude.ts), so mail, calendar and contacts the caller connected there are in
 * reach, and its answer comes back into the call.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  mayUseOwnClaude,
  ownRoutes,
} from "../_shared/claude-byo/own-routes.ts";
import type { VoiceProjectRoute } from "./project-routes-brief.ts";

/** Whether the caller has their own Claude in this org; false when it can't be read, so the call still opens. */
export async function hasOwnClaude(
  db: DbClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  try {
    return (
      (await mayUseOwnClaude(db, tenantId, userId)) &&
      (await ownRoutes(db, tenantId, userId)).length > 0
    );
  } catch (error) {
    console.error("[carmen-realtime-session] own Claude:", error);
    return false;
  }
}

/**
 * Sends the voice model to ask_carmen for what only the caller's own Claude can reach. Empty
 * without one, and for a caller with projects: a project may take the question first.
 */
export function ownClaudeInstructions(
  ownClaude: boolean,
  projectRoutes: Array<VoiceProjectRoute>,
): string {
  if (!ownClaude || projectRoutes.length > 0) {
    return "";
  }
  return [
    "=== Claude האישי של המשתמש ===",
    "- ask_carmen מגיע ל-Claude האישי של המשתמש ולכל מה שהמשתמש חיבר שם: מייל, יומן, אנשי קשר וקבצים, למשל Outlook ו-Gmail.",
    "- בקשה על מייל, יומן, פגישות, קבצים, או אנשי קשר ב-Outlook או ב-Gmail: קראי מיד ל-ask_carmen עם הבקשה המלאה. אל תגידי שאין לך גישה או חיבור לפני שחזרה משם תשובה לבקשה הזו.",
    "- איש קשר לשיחה או להודעה: קודם find_contact. כשלא נמצא בטלפון, חפשי גם דרך ask_carmen לפני שאת מבקשת מספר.",
    '- אמרי "מצאתי" או "לא מצאתי" על איש קשר רק לפי תשובה שחזרה מחיפוש בשיחה הזו. חיפוש שנקטע או לא החזיר תשובה הוא לא תשובה: קראי שוב ל-find_contact עם אותו שם, אלא אם המשתמש כבר ביקש לעצור או משהו אחר.',
    "- גם בקשה לרשום, לעדכן, לשמור או לתזכר משהו שאין לו כלי בטלפון עוברת ב-ask_carmen. אל תגידי שרשמת, עדכנת או שמרת לפני שחזרה משם תשובה שזה נעשה.",
    "- את הבקשה ל-ask_carmen פתחי ישר בעניין עצמו, בלי שם של עוזר בתחילתה. רק כשהמשתמש פנה במפורש לכרמן או למיני מי, השאירי את השם בתחילת הבקשה, כי הוא מעביר אותה לשם.",
    "- שם הכלי פנימי: אל תגידי אותו בקול, ואל תזכירי את כרמן אם המשתמש לא הזכיר אותה.",
    "- אל תציעי מיוזמתך לבדוק קמפיינים, לידים או משימות שיווק, גם בשתיקה או כשמשהו נכשל. דברי עליהם רק כשהמשתמש מבקש.",
    "- התשובה מגיעה אחרי כמה שניות, בהודעה נפרדת: אמרי פעם אחת שאת בודקת, המשיכי בשיחה כרגיל, ואל תמציאי תשובה.",
  ].join("\n");
}
