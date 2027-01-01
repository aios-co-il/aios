/** What happens to an answer the group does not get: the owner has it, and is told why. */
import { insertMessage } from "../../_shared/agent-channel/store.ts";
import { ownerPrivateChat } from "../../_shared/project-routes/alert.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ProjectReplyDeps } from "../handler.ts";
import type { ProjectRequest } from "../request.ts";
import type { Withheld } from "./check.ts";

/** The owner gets no WhatsApp before this hour or from the later one on, Israel time. */
const DAY_STARTS = 7;
const DAY_ENDS = 21;

const REASON_TEXT: Record<Withheld, string> = {
  secret: "נראה שיש בה סיסמה או מפתח",
  email: "יש בה כתובת מייל שלא הופיעה בקבוצה",
  phone: "יש בה מספר טלפון שלא הופיע בקבוצה",
  client: "יש בה שם של לקוח שלא הוזכר בקבוצה",
  private_memory: "יש בה טקסט מהזיכרון הפרטי שלך",
  files: "יש בה קובץ, ואת תוכנו אי אפשר לבדוק",
  judged_private: "ייתכן שיש בה משהו פרטי",
  unchecked: "הבדיקה שלה לא הצליחה",
};

/**
 * Notes in the conversation, where the answer is saved, that the group did not get it, and sends
 * the owner both on WhatsApp during the day.
 */
export async function tellOwnerWithheld(
  sb: DbClient,
  send: ProjectReplyDeps["sendWhatsApp"],
  request: ProjectRequest,
  text: string,
  reason: Withheld,
  now = new Date(),
): Promise<void> {
  const note = `תשובה לקבוצה לא נשלחה אליה: ${REASON_TEXT[reason]}.`;
  await insertMessage(sb, {
    tenant_id: request.tenant_id,
    conversation_id: request.conversation_id,
    role: "system",
    speaker: "system",
    channel: "claude",
    content: `⚠️ ${note}`,
    event_type: "system",
    metadata: { whatsapp_delivery: "withheld", project_request_id: request.id },
  });
  const hour = israelHour(now);
  if (!request.owner_user_id || hour < DAY_STARTS || hour >= DAY_ENDS) {
    return;
  }
  try {
    const target = await ownerPrivateChat(sb, {
      tenant_id: request.tenant_id,
      owner_user_id: request.owner_user_id,
    });
    const sent =
      target !== null && (await send(sb, target, `${note}\n\n${text}`));
    if (!sent) {
      console.warn(
        `[carmen-project-reply] owner not told on WhatsApp of ${request.id}`,
      );
    }
  } catch (error) {
    console.error(
      `[carmen-project-reply] owner note for ${request.id} failed:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The hour of the day in Israel, 0 to 23. */
function israelHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
}
