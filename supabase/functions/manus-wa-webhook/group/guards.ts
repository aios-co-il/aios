import {
  fingerprintText,
  isRepeatGroupTurn,
} from "../../_shared/group-repeat/claim.ts";
import { groupMessageInvokesCarmen } from "../../_shared/carmen.ts";
import { isOwnGroupEcho } from "../group-echo.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";
import type { GroupTurn } from "./turn.ts";

/** Drops the line's own mirrored sends and a repeated Carmen turn: the answer, or null. */
export async function dropGroupRepeat(
  { supabase, settings, tenantId }: ManusLine,
  contact: Contact,
  turn: GroupTurn,
): Promise<Response | null> {
  const { groupChatId, groupTenantId, messageId, messageText, authorRaw } =
    turn;
  // ECHO / OUTBOUND GUARD for groups: Manus mirrors our own outbound back as inbound.
  // If author's digits match our connected phone, OR if the body matches an outbound we
  // just sent to this same group within the last 2 minutes, drop it.
  const myDigits = (settings.phone_number || "").toString().replace(/\D/g, "");
  const looksLikeOurOwn =
    !!turn.authorPhone &&
    !!myDigits &&
    (turn.authorPhone === myDigits ||
      turn.authorPhone.endsWith(myDigits) ||
      myDigits.endsWith(turn.authorPhone));
  if (looksLikeOurOwn || contact.isOutgoingFromPhone) {
    console.log("[manus-wa group] dropping own outbound mirror", {
      groupChatId,
      authorPhone: turn.authorPhone,
      myDigits,
      isOutgoingFromPhone: contact.isOutgoingFromPhone,
    });
    return ok({ received: true, ignored: "group_self_echo" });
  }
  if (
    messageText?.trim() &&
    (await isOwnGroupEcho(supabase, {
      tenantIds: [tenantId, groupTenantId],
      groupChatId,
      messageText,
      now: new Date(),
    }))
  ) {
    console.log("[manus-wa group] dropping echoed body of our own outbound", {
      groupChatId,
      bodyPreview: messageText.slice(0, 60),
    });
    return ok({ received: true, ignored: "group_body_echo" });
  }

  // Manus may redeliver the same group turn under a different provider id.
  // Claim a short-lived semantic fingerprint before Carmen runs so those
  // retries cannot produce two replies. Include the resolved author (or LID)
  // so two different people asking the same question remain independent.
  if (
    groupMessageInvokesCarmen(messageText) &&
    (await isRepeatGroupTurn(supabase, "carmen_group_turn", {
      tenantId: groupTenantId,
      parts: [
        groupTenantId,
        groupChatId,
        turn.authorPhone || authorRaw || "unknown",
        fingerprintText(messageText),
      ],
    }))
  ) {
    console.log("[manus-wa group] semantic duplicate dropped", {
      groupChatId,
      authorPhone: turn.authorPhone,
      messageId,
    });
    return ok({
      received: true,
      duplicate: true,
      dedup: "group_fingerprint",
    });
  }
  return null;
}
