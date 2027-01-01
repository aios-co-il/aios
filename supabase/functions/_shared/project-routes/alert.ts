/**
 * Tells a route's owner on WhatsApp that a message to the project was parked (aios#1624): the
 * project's coordinator session was replaced, so the message waits until the new coordinator
 * takes the route over. A private WhatsApp request already gets that answer in its own chat;
 * a group or app request would otherwise fail where the owner may not look.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ProjectRoute } from "./route.ts";
import type { ProjectSend } from "./send.ts";
import { sendWhatsAppAnswer } from "./whatsapp.ts";

/** The part of the parked message the alert quotes. */
const EXCERPT_CHARS = 200;

/** Sends the alert to the owner's private chat; logs and moves on when there is none. */
export async function alertOwnerParked(
  sb: DbClient,
  send: ProjectSend,
): Promise<void> {
  if (send.replyWhatsapp && !send.replyWhatsapp.is_group) {
    return;
  }
  try {
    const target = await ownerPrivateChat(sb, send.route);
    if (!target) {
      console.warn(
        `[project-routes] ${send.route.label}: parked, but the owner has no private WhatsApp chat to alert`,
      );
      return;
    }
    const sent = await sendWhatsAppAnswer(sb, target, parkedAlert(send));
    console.log(
      `[project-routes] ${send.route.label}: owner alert ${sent ? "sent" : "not sent"}`,
    );
  } catch (error) {
    console.error(
      `[project-routes] ${send.route.label}: owner alert failed:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The alert's text: what happened, what was asked, and how the message gets through. */
export function parkedAlert(
  send: Pick<ProjectSend, "route" | "content">,
): string {
  const label = send.route.label;
  const text = send.content.trim();
  const excerpt =
    text.length > EXCERPT_CHARS ? `${text.slice(0, EXCERPT_CHARS)}…` : text;
  return [
    `שים לב: הודעה ל-${label} לא הגיעה עדיין — ההעברה לפרויקט נכשלה.`,
    `ההודעה: "${excerpt}"`,
    `שמרתי אותה, ואנסה שוב בשעה הקרובה. אם לא אצליח, אכתוב בצ'אט שממנו נשלחה.`,
  ].join("\n");
}

/** The owner's private chat on Carmen's line, from their last private request to any project. */
export async function ownerPrivateChat(
  sb: DbClient,
  route: Pick<ProjectRoute, "tenant_id" | "owner_user_id">,
): Promise<CarmenWaNotify | null> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .select("reply_whatsapp")
    .eq("tenant_id", route.tenant_id)
    .eq("user_id", route.owner_user_id)
    .eq("channel", "whatsapp")
    .eq("reply_whatsapp->>is_group", "false")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`owner chat lookup: ${error.message}`);
  }
  const target = data?.reply_whatsapp as CarmenWaNotify | null | undefined;
  return target?.chat_id ? target : null;
}
