import { keepMirroredMessage } from "../echo-keep.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";

/** Drops Manus's mirror of a message this line just sent: the answer, or null. */
export async function dropOwnEcho(
  { supabase, tenantId }: ManusLine,
  contact: Contact,
  { messageId, messageText }: TurnText,
): Promise<Response | null> {
  // ECHO GUARD: Manus mirrors EVERY message (in and out) as inbound @lid events.
  // If we just sent this exact text via Manus or Green API in the last 2 minutes, drop it.
  // A message typed on a Green API phone (outgoingMessageReceived) is a person writing to
  // this line, e.g. "CTO …" from David's own phone: it is kept, never an echo.
  if (
    !contact.isOutgoingFromPhone &&
    contact.isLidEvent &&
    messageText.trim()
  ) {
    const { data: ownOutbound } = await supabase
      .from("chat_messages")
      .select("provider, typed:raw_provider_data->>typeWebhook")
      .eq("tenant_id", tenantId)
      .eq("direction", "outbound")
      .in("provider", ["manus_wa", "green_api"])
      .eq("message_text", messageText)
      .gte("created_at", new Date(Date.now() - 2 * 60 * 1000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1);
    if (ownOutbound && ownOutbound.length > 0) {
      const kept = keepMirroredMessage(ownOutbound[0], messageText);
      if (!kept) {
        console.log("[manus-wa] echo dropped — matches our own outbound", {
          provider: ownOutbound[0].provider,
          messageId,
          bodyPreview: messageText.slice(0, 60),
        });
        return ok({ received: true, ignored: "self_echo" });
      }
      console.log(
        "[manus-wa] keeping Green API Carmen kickoff mirrored by Manus",
        { messageId, bodyPreview: messageText.slice(0, 60) },
      );
    }
  }
  return null;
}
