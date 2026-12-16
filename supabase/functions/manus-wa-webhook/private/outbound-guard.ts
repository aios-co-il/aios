import { outboundThirdPartyGuardDecision } from "../../_shared/carmen-private-routing.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine, TurnText } from "../turn/context.ts";

/** Where Carmen would answer a private message. */
export type PrivateTarget = {
  chatIdForCarmen: string;
  carmenTargetPhone: string;
};

/** Skips an outbound message to a third party that neither names Carmen nor continues her chat. */
export async function skipOutboundToThirdParty(
  { supabase, tenantId, connectionUserId }: ManusLine,
  contact: Contact,
  { messageText }: TurnText,
  { chatIdForCarmen, carmenTargetPhone }: PrivateTarget,
): Promise<Response | null> {
  // OUTBOUND-TO-THIRD-PARTY GUARD: David's phone is the Manus gateway, so every
  // outbound message he sends to any contact flows through this webhook. If the
  // message is outbound, has no trigger keyword, and there is no existing Carmen
  // session for this specific chat, Carmen must not respond.
  if (
    contact.isOutgoingFromPhone &&
    !contact.pairedFromGreenApi &&
    !contact.isGroup
  ) {
    const { data: existingCarmenSession } = await supabase
      .from("carmen_whatsapp_sessions")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .eq("connection_user_id", connectionUserId)
      .eq("chat_id", chatIdForCarmen)
      .maybeSingle();
    const guard = outboundThirdPartyGuardDecision({
      isOutgoingFromPhone: contact.isOutgoingFromPhone,
      pairedFromGreenApi: contact.pairedFromGreenApi,
      isGroup: contact.isGroup,
      messageText,
      hasActiveSessionForChat: !!existingCarmenSession,
    });
    if (guard === "skip") {
      console.log(
        "[manus-wa] outbound-to-third-party: no trigger keyword + no active carmen session → skip",
        {
          chatIdForCarmen,
          carmenTargetPhone,
          bodyPreview: String(messageText).slice(0, 60),
        },
      );
      return ok({ received: true, ignored: "outbound_third_party" });
    }
  }
  return null;
}
