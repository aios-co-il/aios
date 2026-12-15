// The WhatsApp notice: channel, sender, the message and a link to the chat.
import type { NotifyRequest } from "../request/notify-request.ts";

/** The notice text, linking to the tenant's team chat when its slug is known. */
export function noticeText(request: NotifyRequest): string {
  const baseUrl = Deno.env.get("SITE_URL") || "https://aios.co.il";
  const slug = request.tenantSlug || "";
  const chatLink = slug
    ? `${baseUrl}/t/${slug}/team-chat`
    : `${baseUrl}/team-chat`;
  return `🔔 *התראה מצ'אט צוות*\n\n📢 *ערוץ:* ${request.channelName || "ערוץ"}\n👤 *מאת:* ${request.senderName || "חבר צוות"}\n\n💬 ${request.messageContent}\n\n🔗 ${chatLink}`;
}
