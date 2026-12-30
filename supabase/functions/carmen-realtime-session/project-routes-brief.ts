import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ProjectRoute } from "../_shared/project-routes/route.ts";
import { loadProjectRoutes } from "../_shared/project-routes/route.ts";

/** A Claude project the caller may send to by voice: its word and name (aios#1624). */
export type VoiceProjectRoute = Pick<ProjectRoute, "trigger_word" | "label">;

/** The caller's own active project routes; none when they can't be read, so the call still opens. */
export async function loadVoiceProjectRoutes(
  db: DbClient,
  tenantId: string,
  userId: string,
): Promise<Array<VoiceProjectRoute>> {
  try {
    return await loadProjectRoutes(db, tenantId, userId);
  } catch (error) {
    console.error("[carmen-realtime-session] project routes:", error);
    return [];
  }
}

/**
 * Tells the voice model to pass a request for one of the caller's Claude projects to
 * ask_carmen word for word, opening with the project's word: the brain hands a message that
 * starts with it straight to the project (route-run-to-project.ts), and the project's answer
 * arrives in the app chat, not in the call. Empty when the caller has no routes.
 */
export function projectRoutesInstructions(
  routes: Array<VoiceProjectRoute>,
): string {
  if (routes.length === 0) {
    return "";
  }
  const names = routes
    .map((route) =>
      route.label && route.label !== route.trigger_word
        ? `${route.trigger_word} (${route.label})`
        : route.trigger_word,
    )
    .join(", ");
  const example = routes[0].trigger_word;
  return [
    "=== פרויקטים של Claude ===",
    `למשתמש יש פרויקטים של Claude שאפשר לשלוח אליהם פקודות, שאלות ובקשות: ${names}.`,
    `כשהמשתמש פונה לאחד מהם או מבקש להעביר אליו משהו, קראי מיד ל-ask_carmen: המילה של הפרויקט ראשונה, ואחריה הבקשה עצמה במילים של המשתמש, בלי "תעבירי ל..." או "תגידי ל...". למשל "תעבירי ל-${example} לבדוק למה האתר איטי" נשלח כ-"${example} לבדוק למה האתר איטי". אל תסכמי ואל תעני בעצמך.`,
    "כשחוזר שהבקשה הועברה, אמרי רק שאת בודקת ושהתשובה תגיע בצ'אט באפליקציה, בלי להזכיר העברה או פרויקט. אם חזר שזה לא הצליח, אמרי זאת ושאלי אם לנסות שוב.",
  ].join("\n");
}
