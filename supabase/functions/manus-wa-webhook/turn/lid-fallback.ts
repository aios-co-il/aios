import {
  looksLikeRealPhone,
  resolveInboundLidToPhone,
} from "../../_shared/carmen-private-routing.ts";
import type { ManusPayload } from "../payload/types.ts";
import { carmenLidHints, payloadRealPhoneOf } from "./carmen-lid-hints.ts";
import { type Contact, setCounterpart } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";

/** Resolves a counterpart that still looks like a LID, with all of Carmen's allowed phones. */
export async function resolveLidFallback(
  line: ManusLine,
  payload: ManusPayload,
  contact: Contact,
  { messageText }: TurnText,
): Promise<void> {
  // FALLBACK: still only deterministic. Session-based attribution removed — with
  // multiple authorized direct phones it routed Ana → David.
  // A counterpart that is already a real phone is never a LID, even when the
  // gateway marked the chat `@lid` (it puts the real phone in `from`).
  const counterpartLooksLikeLid =
    !contact.counterpartPhone ||
    (!looksLikeRealPhone(contact.counterpartPhone) &&
      (contact.counterpartPhone.replace(/\D/g, "") === contact.fromDigits ||
        // Real IL mobiles are ~12 digits (9725…); WhatsApp LIDs are often 14+ (Ana's is 14).
        contact.counterpartPhone.replace(/\D/g, "").length >= 14));
  if (
    !contact.isGroup &&
    contact.isLidEvent &&
    counterpartLooksLikeLid &&
    messageText.trim() &&
    !contact.lidAutoResolved &&
    !contact.pairedFromGreenApi &&
    !contact.fromMeFlag
  ) {
    try {
      const phone = contact.counterpartPhone || contact.fromDigits;
      const lidKey =
        contact.inboundLidDigits ||
        String(contact.counterpartPhone || contact.fromDigits || "").replace(
          /\D/g,
          "",
        );
      const { allowedPhones, lidAliases, waLidMapPhone } = await carmenLidHints(
        line,
        phone,
        lidKey,
      );
      const resolved = resolveInboundLidToPhone({
        lidDigits: lidKey,
        payloadRealPhone: payloadRealPhoneOf(payload, contact.fromRaw, lidKey),
        lidAliases,
        waLidMapPhone,
        allowedPhones,
      });
      if (resolved.phone) {
        setCounterpart(contact, resolved.phone);
        console.log("[manus-wa] LID fallback → deterministic resolve", {
          aliasPhone: resolved.phone,
          reason: resolved.reason,
          body: messageText.slice(0, 60),
        });
      } else {
        console.log(
          "[manus-wa] LID fallback left unresolved (no session hijack)",
          {
            counterpartPhone: contact.counterpartPhone,
            fromDigits: contact.fromDigits,
            reason: resolved.reason,
            preview: messageText.slice(0, 60),
          },
        );
      }
    } catch (err) {
      console.error("[manus-wa] LID fallback resolution failed:", err);
    }
  }
}
