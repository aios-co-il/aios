import { samePhone } from "../../same-phone.ts";
import type { CarmenHandleResult } from "../contracts.ts";
import { isShortAck, messageRequestsEnd } from "../session-end.ts";
import type { ScopedTurn } from "../turn/contracts.ts";

/**
 * Why this turn may not open a new session, or null when it may.
 * No active session — any allowed 1:1/group message can start one, but only if it
 * includes the trigger keyword (checked next). This is required for direct Manus
 * chats where the user's "כרמן" arrives as inbound to Carmen's number.
 */
export function refuseNewSession(turn: ScopedTurn): CarmenHandleResult | null {
  const { ctx, cfg, automation } = turn;
  const { messageText, connectionUserId } = ctx;
  // Don't open a brand-new session from an end-message ("סיימנו כרמן" / "תודה כרמן"),
  // even though it contains the trigger keyword. Same for short acks.
  if (messageRequestsEnd(messageText, cfg.end_keyword)) {
    return { handled: false, reason: "end_message_no_session" };
  }
  if (isShortAck(messageText)) {
    return { handled: false, reason: "ack_no_session" };
  }

  // Legacy compatibility: filter by connection_user_id if set and integration not pinned.
  const pinnedIntegrationId = automation.configuration?.carmen_integration_id;
  const pinnedConnectionUserId =
    automation.configuration?.carmen_connection_user_id;
  if (
    !pinnedIntegrationId &&
    pinnedConnectionUserId &&
    pinnedConnectionUserId !== connectionUserId
  ) {
    return { handled: false, reason: "connection_user_filter" };
  }
  return outsideScope(turn);
}

/** Scope enforcement — merged policy (Agent → הרשאות שיחה) overrides automation when set. */
function outsideScope(turn: ScopedTurn): CarmenHandleResult | null {
  const { ctx, chatId, mergedScope } = turn;
  const { phoneNumber, sourcePhoneNumber, isGroup, isManualOutgoing } = ctx;
  const scopeMode = mergedScope.scopeMode;
  const allowedPhones: Array<string> = mergedScope.allowedPhones;
  const allowedGroups: Array<string> = mergedScope.allowedGroups;
  if (scopeMode === "specific_phone" && !isGroup) {
    // `sourcePhoneNumber` is the CONNECTED account — i.e. always the operator
    // themselves. On the operator's own OUTBOUND messages (isManualOutgoing) it
    // must NOT be used to match `carmen_allowed_phones`: otherwise every message
    // the operator sends to ANY third party (e.g. a private chat with a colleague)
    // self-matches and Carmen replies where she shouldn't. For inbound messages
    // behaviour is unchanged. Match the counterpart (phoneNumber/chatId) instead.
    const phoneCandidates = (
      [phoneNumber, chatId?.split("@")?.[0]] as Array<string | null | undefined>
    )
      .concat(isManualOutgoing ? [] : [sourcePhoneNumber])
      .map((p) => (p || "").replace(/[^0-9]/g, ""))
      .filter(Boolean);
    // Full last-nine-digit match: a short allowlist entry never admits by suffix.
    const isPhoneAllowed = allowedPhones.some((p: string) =>
      phoneCandidates.some((candidate: string) => samePhone(candidate, p)),
    );
    if (!isPhoneAllowed) {
      console.log("[carmen] blocked by scope_phone", {
        chatId,
        phoneNumber,
        sourcePhoneNumber,
        phoneCandidates,
      });
      return { handled: false, reason: "scope_phone" };
    }
  } else if (scopeMode === "specific_group") {
    const groupIdBare = chatId ? chatId.split("@")[0] : null;
    const groupMatches =
      isGroup &&
      allowedGroups.some(
        (g: string) => g === chatId || (groupIdBare && g === groupIdBare),
      );
    if (!groupMatches) {
      console.log("[carmen] blocked by scope_group", {
        chatId,
        isGroup,
        allowedGroups,
      });
      return { handled: false, reason: "scope_group" };
    }
  }
  return null;
}
