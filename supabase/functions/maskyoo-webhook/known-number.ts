/**
 * Auto-register / lookup the Maskyoo called number (DID).
 * Allows the user to map numbers to clients/categories and to ignore some.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { HookParams } from "./params.ts";

export type KnownNumberResult =
  { ignored: true } | { ignored: false; client_id: string | null };

/** The DID's mapped client, or ignored; an unknown DID is registered first. */
export async function registerCalledNumber(
  supabase: SupabaseClient,
  tenant_id: string,
  calleePhone: string,
  params: HookParams,
): Promise<KnownNumberResult> {
  const calleeLast9 = calleePhone.slice(-9);
  const { data: knownNumber } = await supabase
    .from("maskyoo_numbers")
    .select("id, client_id, is_ignored, label")
    .eq("tenant_id", tenant_id)
    .eq("phone_last9", calleeLast9)
    .maybeSingle();

  if (knownNumber?.is_ignored) {
    console.info("maskyoo-webhook: ignored number", { calleeLast9 });
    return { ignored: true };
  }

  const maskyooName = readDidName(params);
  if (!knownNumber) {
    await supabase.from("maskyoo_numbers").insert({
      tenant_id,
      phone_last9: calleeLast9,
      display_number:
        params.maskyoo || params.maskyoo_unformatted || calleePhone,
      label: maskyooName,
      category: "general",
    });
  } else if (maskyooName && !knownNumber.label) {
    // Backfill the Maskyoo display name once we receive it.
    await supabase
      .from("maskyoo_numbers")
      .update({ label: maskyooName })
      .eq("id", knownNumber.id);
  }
  return { ignored: false, client_id: knownNumber?.client_id ?? null };
}

/** The human-friendly name configured for this DID inside Maskyoo. */
function readDidName(params: HookParams): string | null {
  return (
    params.name ||
    params.did_name ||
    params.cdr_did_name ||
    params.destination_name ||
    params.ddi_name ||
    params.line_name ||
    null
  );
}
