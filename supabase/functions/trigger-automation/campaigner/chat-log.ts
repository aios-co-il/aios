/** What a sent campaigner message records in chat history. */
export type CampaignerChatLog = {
  tenantId: string;
  connectionUserId: unknown;
  chatId: string;
  message: string;
  sendTarget: unknown;
  sendResult: unknown;
};

/**
 * Saves the sent message to chat_messages as a staff alert, linked to the
 * lead or client with the same phone. A failure is logged, never thrown:
 * the message was already sent.
 */
export async function logCampaignerMessage(
  supabase: any,
  log: CampaignerChatLog,
): Promise<void> {
  const { tenantId, chatId } = log;
  try {
    // Determine lead_id or client_id from the chatId (phone number)
    const phoneFromChat = chatId.replace("@c.us", "").replace("@g.us", "");
    const last9Digits = phoneFromChat.slice(-9);

    // Try to find matching lead or client by phone
    let leadId = null;
    let clientId = null;

    const { data: matchingLead } = await supabase
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("phone", `%${last9Digits}`)
      .limit(1)
      .maybeSingle();

    if (matchingLead) {
      leadId = matchingLead.id;
    } else {
      const { data: matchingClient } = await supabase
        .from("clients")
        .select("id")
        .eq("tenant_id", tenantId)
        .ilike("phone", `%${last9Digits}`)
        .limit(1)
        .maybeSingle();

      if (matchingClient) {
        clientId = matchingClient.id;
      }
    }

    const { error: chatError } = await supabase.from("chat_messages").insert({
      tenant_id: tenantId,
      connection_user_id: log.connectionUserId,
      lead_id: leadId,
      client_id: clientId,
      sender_phone: phoneFromChat,
      message_text: log.message,
      direction: "outbound",
      channel: "whatsapp",
      provider: "green_api",
      raw_provider_data: {
        automation: true,
        send_target: log.sendTarget,
        sendResult: log.sendResult,
      },
      // A message to the campaigner, never logged on a client card.
      send_kind: "staff_alert",
    });

    if (chatError) {
      console.error("Error saving message to chat_messages:", chatError);
    }
  } catch (saveError) {
    console.error("Error saving to chat_messages:", saveError);
  }
}
