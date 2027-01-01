import { z } from "npm:zod@3.25.76";
import { appOrigin } from "../../_shared/carmen/skin-gallery.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { readPhoneAction } from "./phone-request-actions.ts";
import { israelLabel, QUIET_PHONE_MS } from "./phone-ring-state.ts";
import { ringUserId } from "./phone-ring-user.ts";

const answerSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("added"),
    id: z.string().uuid(),
    app: z.string(),
    synced_at: z.string(),
  }),
  z.object({ status: z.literal("no_phone") }),
  z.object({ status: z.literal("unsupported") }),
]);

const NO_USER =
  "לא בוצע: לא זוהה המשתמש שמבקש, ופעולה נשלחת רק לטלפון של מי שמבקש. אם הוא איש צוות, מנהל הארגון יכול לרשום את מספר הוואטסאפ שלו בכרטיס העובד.";
const REFUSALS = {
  no_phone:
    "לא בוצע: אף טלפון של המשתמש לא מחובר. צריך את אפליקציית AIOS לאנדרואיד בגרסה האחרונה, ולפתוח אותה פעם אחת כשהוא מחובר.",
  unsupported:
    "לא בוצע: הגרסה של האפליקציה בטלפון עוד לא יודעת לקבל את הפעולה הזאת מבחוץ. אחרי עדכון האפליקציה ופתיחה שלה זה יעבוד. בתוך האפליקציה עצמה אפשר לנסות לבקש את זה כבר עכשיו.",
};

/**
 * Leaves an action waiting on the caller's own phone. Nothing runs here: the phone shows what was
 * asked and runs it after the person's tap, so the answer never says that it was done.
 */
export async function executeRunOnPhone(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  now = new Date(),
) {
  const action = readPhoneAction(args);
  if ("error" in action) {
    return action;
  }
  const userId = await ringUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const { data, error } = await context.supabase.rpc("phone_request_add", {
    p_tenant_id: context.tenantId,
    p_user_id: userId,
    p_tool: action.tool,
    p_arguments: action.arguments,
    p_needs: action.needs,
  });
  if (error) {
    throw error;
  }
  const answer = answerSchema.parse(data);
  if (answer.status !== "added") {
    return { error: REFUSALS[answer.status] };
  }

  const quiet = now.getTime() - Date.parse(answer.synced_at) > QUIET_PHONE_MS;
  return {
    status: "waiting_on_phone",
    link: `${appOrigin(null, Deno.env.get("APP_URL"))}/phone/${answer.id}`,
    notes: [
      "הפעולה עוד לא בוצעה. היא מחכה בטלפון של המשתמש, ותרוץ רק אחרי שהוא לוחץ. לשלוח לו את הקישור: מהטלפון הוא נפתח מיד באפליקציה. בלי הקישור תגיע גם התראה, תוך עד 10 דקות. הבקשה תקפה לשעה.",
      ...(quiet
        ? [
            `הטלפון לא התחבר למערכת מאז ${israelLabel(answer.synced_at)}, ולכן ההתראה תגיע רק כשיתחבר שוב.`,
          ]
        : []),
    ],
  };
}
