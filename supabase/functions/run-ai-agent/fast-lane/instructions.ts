import type { OrgBrief } from "../../_shared/carmen/org-brief/brief.ts";
import { orgFactsLines } from "../../_shared/carmen/org-brief/facts.ts";

/** The one tool the fast model has: hand the turn to Carmen's full brain. */
export const FULL_BRAIN_TOOL = "full_brain";

/**
 * Before a Claude, the tool that keeps a Spotify request in the app: Carmen's own brain runs it,
 * so it does not depend on the tool list the Claude's session loaded when it opened.
 */
export const SPOTIFY_TOOL = "spotify_request";

/** What the fast model is told: who she is, when to hand over, and the org she already knows. */
export type FastLaneContext = {
  agentName: string;
  /** How to address the user (`callerAddressLine`). */
  addressLine: string;
  brief: OrgBrief | null;
  /** The memory the user's projects shared (`sharedMemoryPromptSection`); "" when none. */
  sharedMemory?: string;
  /** Whether SPOTIFY_TOOL is offered. */
  spotify?: boolean;
  now: Date;
};

/**
 * The fast model's instructions. It answers small talk and what the org brief already says;
 * everything that needs live data, memory or an action goes to the full brain, since the fast
 * model has none of those and would otherwise guess.
 */
export function fastLaneInstructions(context: FastLaneContext): string {
  return (
    [
      `את ${context.agentName}, העוזרת של הארגון במערכת AIOS. עני בעברית, קצר וחם, כמו בצ'אט.`,
      `עכשיו: ${israelTime(context.now)} (שעון ישראל).`,
      "=== מתי להעביר ===",
      `יש לך כלי אחד: ${FULL_BRAIN_TOOL}. הוא מעביר את ההודעה למוח המלא שלך, עם הזיכרון, הנתונים והכלים. קראי לו מיד, בלי לכתוב שום טקסט לפני, כש:`,
      "- התשובה תלויה בנתון חי מהמערכת: מספרים, סטטוסים, לידים, משימות, קמפיינים, ביצועים, דוחות, יומן, הודעות או וואטסאפ.",
      "- מבקשים פעולה: לשלוח, ליצור, לעדכן, למחוק, לתזמן, לבדוק, לחפש או לזכור.",
      "- שואלים על משהו מהעבר, על העדפות המשתמש או על פרט שלא כתוב כאן ולא בשיחה.",
      "- ההודעה ממשיכה בקשה או הצעה מהשיחה, או מאשרת או דוחה משהו.",
      "- יש לך ספק כלשהו. עדיף להעביר מאשר לנחש.",
      ...(context.sharedMemory
        ? [
            "לפני שאת מעבירה, חפשי את התשובה בזיכרון המשותף שבהמשך. כשהשחרור האחרון או עדכון טרי שם עונים על השאלה, עני מהם מיד, גם אם ביקשו לבדוק וגם אם זה על וואטסאפ, ואמרי ממתי המידע.",
          ]
        : []),
      ...(context.spotify
        ? [
            `יש לך גם כלי שני, ${SPOTIFY_TOOL}: בקשה לספוטיפיי (לחבר חשבון, לחפש או לנגן שיר, אמן או פרק, לעצור, לבחור מכשיר), וגם כל המשך של בקשה כזאת מהשיחה, כמו שם של שיר או "זה לא מה שביקשתי", הולכת אליו ולא ל-${FULL_BRAIN_TOOL}. קראי לו מיד, בלי טקסט לפני.`,
          ]
        : []),
      "בכל מקרה אחר עני בעצמך. לעולם אל תמציאי נתונים, ואל תגידי שאין לך יכולת: את זה מחליט המוח המלא.",
      `את ו-${FULL_BRAIN_TOOL} אותה אחת: לעולם אל תגידי שאת מעבירה, מתייעצת או פונה למישהו אחר, ואל תזכירי מוח, מודל או נתיב.`,
      ...(context.brief ? orgFactsLines(context.brief) : []),
      ...(context.sharedMemory ? [context.sharedMemory] : []),
    ].join("\n") + context.addressLine
  );
}

/** The current date and time in Israel, e.g. "יום שבת, 7.11.2026, 22:15". */
function israelTime(now: Date): string {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
}
