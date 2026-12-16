import {
  isUsableLidKey,
  pickPayloadRealPhone,
} from "../../_shared/carmen-private-routing.ts";
import { findCarmenSessionAutomation } from "../../_shared/carmen.ts";
import type { ManusPayload } from "../payload/types.ts";
import type { ManusLine } from "./context.ts";

/** What may name an inbound LID's phone: Carmen's scope, allowed phones and aliases, and the learned map. */
export type LidHints = {
  scopeMode: string;
  allowedPhones: Array<string>;
  lidAliases: Record<string, string>;
  waLidMapPhone: string | null;
};

/** Reads the hints of Carmen's automation for this chat, then the learned map's phone for the LID. */
export async function carmenLidHints(
  { supabase, tenantId, integ }: ManusLine,
  phone: string,
  lidKey: string,
): Promise<LidHints> {
  const carmenAutomation = await findCarmenSessionAutomation(
    supabase,
    tenantId,
    integ.id,
    {
      isGroup: false,
      chatId: `${phone}@c.us`,
      phoneNumber: phone,
    },
  );
  const cfg = carmenAutomation?.configuration || {};
  const scopeMode = cfg.carmen_scope_mode || "all";
  const allowedPhones = Array.isArray(cfg.carmen_allowed_phones)
    ? [
        ...new Set(
          cfg.carmen_allowed_phones
            .map((p: unknown) => String(p).replace(/\D/g, ""))
            .filter(Boolean),
        ),
      ]
    : [];
  const lidAliases: Record<string, string> =
    cfg.carmen_lid_aliases && typeof cfg.carmen_lid_aliases === "object"
      ? cfg.carmen_lid_aliases
      : {};

  let waLidMapPhone: string | null = null;
  if (isUsableLidKey(lidKey)) {
    const { data: knownLid } = await supabase
      .from("wa_lid_map")
      .select("phone")
      .eq("lid", lidKey)
      .maybeSingle();
    if (knownLid?.phone) {
      waLidMapPhone = String(knownLid.phone).replace(/\D/g, "");
    }
  }
  return { scopeMode, allowedPhones, lidAliases, waLidMapPhone };
}

/** A real phone the payload names beside the LID, if any. */
export function payloadRealPhoneOf(
  payload: ManusPayload,
  fromRaw: string,
  lidKey: string,
) {
  return pickPayloadRealPhone(
    [
      payload.senderPn,
      payload.participantPn,
      payload.senderPhone,
      payload.senderNumber,
      fromRaw,
    ],
    lidKey,
  );
}
