import {
  isUsableLidKey,
  pickPayloadRealPhone,
} from "../../_shared/carmen-private-routing.ts";
import type { ManusPayload } from "../payload/types.ts";
import { type Contact, setCounterpart } from "./contact.ts";
import type { ManusLine } from "./context.ts";

/** Resolves an inbound private LID from the payload's real phone, or the learned map. */
export async function resolveLidFromPayload(
  { supabase, connectionUserId }: ManusLine,
  payload: ManusPayload,
  contact: Contact,
): Promise<void> {
  // AUTO LID RESOLUTION 1/2 — real phone in the payload. Newer Baileys exposes the
  // sender's actual number alongside the LID (senderPn / participantPn); if the
  // gateway forwards any real-phone field that differs from the LID digits, use it
  // directly — no aliases or pairing needed.
  if (contact.isLidEvent && !contact.isOutgoingFromPhone && !contact.isGroup) {
    const lidDigits = contact.inboundLidDigits;
    const payloadPhone = pickPayloadRealPhone(
      [
        payload.senderPn,
        payload.participantPn,
        payload.senderPhone,
        payload.senderNumber,
        contact.fromRaw,
      ],
      lidDigits,
    );
    if (payloadPhone) {
      setCounterpart(contact, payloadPhone);
      contact.lidAutoResolved = true;
      console.log(
        "[manus-wa] LID auto-resolved from payload real-phone field",
        { lid: lidDigits, phone: contact.counterpartPhone },
      );
      // Persist the mapping so future events resolve even without the payload field.
      if (isUsableLidKey(lidDigits)) {
        supabase
          .from("wa_lid_map")
          .upsert(
            {
              lid: lidDigits,
              phone: contact.counterpartPhone,
              connection_user_id: connectionUserId,
              source: "payload",
            },
            { onConflict: "lid" },
          )
          .then(
            () => {},
            () => {},
          );
      }
    } else if (isUsableLidKey(lidDigits)) {
      // AUTO LID RESOLUTION 2/2 — learned map. Any previously learned lid→phone pair
      // (from payload fields or Green-API pairing, across all tenants on this system)
      // resolves deterministically with zero configuration.
      const { data: known } = await supabase
        .from("wa_lid_map")
        .select("phone")
        .eq("lid", lidDigits)
        .maybeSingle();
      if (known?.phone) {
        setCounterpart(contact, String(known.phone));
        contact.lidAutoResolved = true;
        console.log("[manus-wa] LID auto-resolved from learned map", {
          lid: lidDigits,
          phone: contact.counterpartPhone,
        });
      }
    }
  }
}
