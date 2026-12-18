// The per-lead plan (normalized phone, changed or not) and its writes, always
// filtered by the caller's tenant.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { normalizePhoneIsraelToE164 } from "./phone-e164.ts";

export type PhoneUpdate = {
  id: string;
  phone: string | null;
  original: string | null;
  normalized: string | null;
  changed: boolean;
  reason?: string;
};

export type PhonePlan = {
  updates: Array<PhoneUpdate>;
  changedCount: number;
  invalidCount: number;
};

/** Normalizes each lead's phone and counts the changed and unrecognized ones. */
export function planPhoneUpdates(
  leads: Array<{ id: string; phone: unknown }>,
): PhonePlan {
  const updates: Array<PhoneUpdate> = [];
  let changedCount = 0;
  let invalidCount = 0;

  for (const lead of leads) {
    const original = (lead.phone ?? "").toString();
    const normalized = normalizePhoneIsraelToE164(original);
    const changed = normalized !== null && normalized !== original;

    if (changed) {
      changedCount++;
    }
    if (!normalized) {
      invalidCount++;
    }

    updates.push({
      id: lead.id,
      phone: normalized,
      original: original || null,
      normalized,
      changed,
      reason: normalized ? undefined : "unrecognized_format",
    });
  }
  return { updates, changedCount, invalidCount };
}

/** Writes each changed phone; a failed write is logged and the rest go on. */
export async function applyPhoneUpdates(
  supabase: SupabaseClient,
  tenantId: string,
  updates: Array<PhoneUpdate>,
): Promise<void> {
  for (const u of updates) {
    if (!u.changed) {
      continue;
    }
    const { error: updateError } = await supabase
      .from("leads")
      .update({ phone: u.phone })
      .eq("id", u.id)
      .eq("tenant_id", tenantId);

    if (updateError) {
      // continue but record failure
      console.error("Failed updating lead phone:", u.id, updateError);
    }
  }
}
