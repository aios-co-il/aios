import {
  isUsableLidKey,
  resolveInboundLidToPhone,
  shouldMarkResolvedLidAsOutgoing,
} from "../../_shared/carmen-private-routing.ts";
import type { ManusPayload } from "../payload/types.ts";
import { carmenLidHints, payloadRealPhoneOf } from "./carmen-lid-hints.ts";
import { type Contact, setCounterpart } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";

/** Resolves an inbound private LID through Carmen's aliases, the learned map or her one allowed phone. */
export async function resolveLidThroughCarmen(
  line: ManusLine,
  payload: ManusPayload,
  contact: Contact,
  { messageText }: TurnText,
): Promise<void> {
  const { supabase, connectionUserId } = line;
  // Manus can emit phone-app messages as opaque @lid IDs instead of the real phone.
  // Resolve DETERMINISTICALLY only (payload real phone / carmen_lid_aliases /
  // wa_lid_map / single allowed phone). Never attribute an inbound LID to the
  // "freshest Carmen session" when multiple phones are authorized — that hijacked
  // Ana's private DMs into David's chat (reply "היי דוד" on David's thread).
  // fromMeFlag guard: when David sends OUTBOUND to a third party, the to-field is
  // already a real phone — do not overwrite it.
  if (
    !contact.isGroup &&
    !contact.pairedFromGreenApi &&
    contact.isLidEvent &&
    !contact.fromMeFlag &&
    !contact.lidAutoResolved
  ) {
    try {
      const lidKey =
        contact.inboundLidDigits ||
        String(contact.counterpartPhone || "").replace(/\D/g, "");
      const { scopeMode, allowedPhones, lidAliases, waLidMapPhone } =
        await carmenLidHints(line, contact.counterpartPhone, lidKey);

      const resolved = resolveInboundLidToPhone({
        lidDigits: lidKey,
        payloadRealPhone: payloadRealPhoneOf(payload, contact.fromRaw, lidKey),
        lidAliases,
        waLidMapPhone,
        // Only use single-allowed fallback for specific_phone scope; otherwise leave unresolved
        allowedPhones:
          scopeMode === "specific_phone"
            ? allowedPhones
            : allowedPhones.length === 1
              ? allowedPhones
              : [],
      });

      if (resolved.phone) {
        const aliasPhone = resolved.phone;
        setCounterpart(contact, aliasPhone);
        // Inbound LID stays inbound — never flip to "manual outgoing" (that kept
        // replies on the operator/David thread after a wrong session attribution).
        if (shouldMarkResolvedLidAsOutgoing()) {
          contact.isOutgoingFromPhone = true;
          contact.sourcePhoneNumber = aliasPhone;
        }
        if (isUsableLidKey(lidKey) && lidKey !== aliasPhone) {
          supabase
            .from("wa_lid_map")
            .upsert(
              {
                lid: lidKey,
                phone: aliasPhone,
                connection_user_id: connectionUserId,
                source: resolved.reason,
              },
              { onConflict: "lid" },
            )
            .then(
              () => {},
              () => {},
            );
        }
        console.log("[manus-wa] resolved LID for Carmen direct flow", {
          fromRaw: contact.fromRaw,
          aliasPhone,
          aliasReason: resolved.reason,
          scopeMode,
          manualLike: contact.isOutgoingFromPhone,
        });
      } else {
        console.log(
          "[manus-wa] LID unresolved (deterministic only — no session hijack)",
          {
            lid: lidKey,
            reason: resolved.reason,
            allowedCount: allowedPhones.length,
            preview: messageText.slice(0, 60),
          },
        );
      }
    } catch (err) {
      console.error("[manus-wa] LID Carmen resolution failed:", err);
    }
  }
}
