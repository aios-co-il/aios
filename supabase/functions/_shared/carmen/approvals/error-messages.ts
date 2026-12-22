/**
 * Approval error codes (carmen-approval-execute, resume-agent-run, chat picker) in
 * the words the user sees. Carmen's chat replies and the approvals screen both read it.
 */
export const APPROVAL_ERROR_MESSAGES_HE: Readonly<Record<string, string>> =
  Object.freeze({
    approver_role_required: "הפעולה הזו דורשת אישור של בעלים או מנהל/ת סוכנות",
    not_requester: "רק מי שביקש את הפעולה או מנהל/ת יכולים להחליט עליה",
    approver_required: "לא זוהה משתמש מאשר",
    no_identity: "לא זוהה משתמש מאשר",
    approval_not_found: "הבקשה לא נמצאה",
    expired: "פג תוקף הבקשה",
    in_progress: "הבקשה כבר בביצוע",
    not_pending: "הבקשה כבר טופלה",
    "approval already decided": "הבקשה כבר טופלה",
    rejected: "הבקשה נדחתה קודם",
    unknown_tool: "אין מנגנון ביצוע לפעולה הזו",
    // The sales agent's messages to a lead (_shared/lead-agent/approved-message.ts).
    outside_sending_hours:
      "ההודעה לא נשלחה ונשארה בתור. פולואפ ותזכורת יוצאים בימים א׳ עד ה׳ 08:30 עד 20:00 ובשישי עד 14:00, ואפשר לאשר שוב בשעות האלה",
    conversation_started: "ההודעה לא נשלחה, כי כבר יש שיחה עם הליד",
    lead_moved_on: "ההודעה לא נשלחה, כי הליד כבר התקדם",
    lead_not_relevant: "ההודעה לא נשלחה, כי הליד סומן לא רלוונטי",
    meeting_changed: "ההודעה לא נשלחה, כי הפגישה השתנתה",
    lead_agent_is_off: "ההודעה לא נשלחה, כי סוכן הלידים כבוי",
    not_an_open_lead: "ההודעה לא נשלחה, כי הליד כבר לא פתוח",
    sent_but_not_saved_in_chat:
      "ההודעה נשלחה לליד, אבל לא נשמרה בצ׳אט. אין לשלוח אותה שוב",
    // 401 from the edge function: the browser session is no longer valid.
    unauthorized: "צריך להתחבר מחדש",
    // run-ai-agent decision tools in a run no person typed (AIO-241).
    approval_not_allowed_in_automation:
      "אוטומציה לא מאשרת ולא דוחה בקשות ממתינות.",
    approval_not_allowed_in_task: "משימה לא מאשרת ולא דוחה בקשות ממתינות.",
  });

/** The Hebrew message for an approval error code, or null for anything else. */
export function approvalMessageHe(code: unknown): string | null {
  // Object.entries, not a lookup: a code such as "constructor" is not a message. The app's
  // TypeScript lib has no Object.hasOwn.
  const known = Object.entries(APPROVAL_ERROR_MESSAGES_HE);
  return known.find(([key]) => key === code)?.[1] ?? null;
}
