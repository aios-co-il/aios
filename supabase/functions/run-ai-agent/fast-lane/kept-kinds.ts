/**
 * Requests that Carmen's own brain answers even in a chat that goes to a Claude project: its tools
 * finish them in the turn, and do not depend on the tool list the Claude's session loaded.
 */
export type KeptKind = "spotify" | "reminder";

type KeptRequest = {
  /** The tool the fast model calls to keep the turn. */
  tool: string;
  description: string;
  /** When to call it, as the fast model's instructions say it. */
  when: string;
};

export const KEPT_REQUESTS: Record<KeptKind, KeptRequest> = {
  spotify: {
    tool: "spotify_request",
    description:
      "מטפל בבקשה לספוטיפיי של המשתמש: חיבור החשבון, חיפוש שיר, אמן או פרק, ניגון, עצירה ומכשירים.",
    when: 'בקשה לספוטיפיי (לחבר חשבון, לחפש או לנגן שיר, אמן או פרק, לעצור, לבחור מכשיר), וגם כל המשך של בקשה כזאת מהשיחה, כמו שם של שיר או "זה לא מה שביקשתי"',
  },
  reminder: {
    tool: "reminder_request",
    description:
      "מטפל בתזכורות של המשתמש לעצמו, בוואטסאפ או בצלצול בטלפון, וצלצול לפני פגישות ביומן: קביעה, בדיקה אילו תזכורות קיימות, שינוי וביטול.",
    when: 'בקשה שתזכירי למשתמש עצמו משהו בשעה או בתאריך ("תזכירי לי", "תתריעי לי"), שמשימה או פגישות ביומן יצלצלו לו בטלפון או בצליל מסוים ("חלילים לפני כל זום"), שאלה או ביטול של תזכורת כזאת, וגם כל המשך של בקשה כזאת מהשיחה, כמו השעה שביקשת. תזכורת לאדם אחר, משימה לצוות או "תזכירי לי מה אמרנו" אינן בקשה כזאת',
  },
};

/** The kind whose tool the fast model called, or null for any other hand-over reason. */
export function keptKindOf(tool: string): KeptKind | null {
  const kinds = Object.keys(KEPT_REQUESTS) as Array<KeptKind>;
  return kinds.find((kind) => KEPT_REQUESTS[kind].tool === tool) ?? null;
}
