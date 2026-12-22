// A WhatsApp chat or group can be linked to team channels; each message is
// mirrored there, with its file when the link forwards files.
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { GreenMessageData } from "./green-api/payload.ts";

type TeamAttachment = { name: string; url: string; type: "image" | "file" };

/** Mirrors one message to the team channels linked to its chat or group. */
export async function forwardToTeamChannels(
  supabaseClient: Pick<DbClient, "from">,
  tenantId: string,
  connectionUserId: string | null,
  chatId: string,
  senderName: string | null | undefined,
  messageText: string,
  messageData: GreenMessageData,
  whatsappGroupId?: string | null,
): Promise<void> {
  if (!connectionUserId) {
    return;
  }
  try {
    // Find linked team channels - by whatsapp_group_id or whatsapp_chat_id
    let query = supabaseClient
      .from("team_channel_whatsapp_links")
      .select("channel_id, forward_files, display_name")
      .eq("tenant_id", tenantId);

    if (whatsappGroupId) {
      query = query.eq("whatsapp_group_id", whatsappGroupId);
    } else {
      query = query.eq("whatsapp_chat_id", chatId);
    }

    const { data: links, error } = await query;

    if (error) {
      console.error(
        "❌ Error querying team_channel_whatsapp_links:",
        error.message,
      );
      return;
    }

    if (!links?.length) {
      return;
    }

    const attachments = messageAttachments(messageData);
    for (const link of links) {
      const prefix = `📱 *וואטסאפ* | ${senderName || chatId.split("@")[0]}`;
      const { error: insertErr } = await supabaseClient
        .from("team_messages")
        .insert({
          channel_id: link.channel_id,
          tenant_id: tenantId,
          sender_id: connectionUserId,
          content: `${prefix}\n${messageText}`,
          is_edited: false,
          ...(link.forward_files && attachments.length > 0
            ? { attachments }
            : {}),
        });

      if (insertErr) {
        console.error(
          "❌ Failed to forward to team channel:",
          insertErr.message,
        );
      }
    }
  } catch (e) {
    console.error("❌ Error forwarding to team channels:", e);
  }
}

/** The message's file, as a team-message attachment. */
function messageAttachments(
  messageData: GreenMessageData,
): Array<TeamAttachment> {
  const fileData = messageData?.fileMessageData;
  if (!fileData?.downloadUrl) {
    return [];
  }
  const isImage = messageData?.typeMessage === "imageMessage";
  return [
    {
      name: fileData.fileName || (isImage ? "image.jpg" : "file"),
      url: fileData.downloadUrl,
      type: isImage ? "image" : "file",
    },
  ];
}
