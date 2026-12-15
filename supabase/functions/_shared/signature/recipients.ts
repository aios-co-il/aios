import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import { omitColumns } from "./omit-columns.ts";

export type SignatureRecipientRow = {
  document_id: string;
  tenant_id: string;
  name: string;
  email: string;
  sign_order: number;
  signature_position: unknown;
  role: string;
  field_values: Record<string, string>;
};

/**
 * Inserts a signer. Databases without `field_values` or
 * `signature_position` get the row without those columns.
 */
export async function insertSignatureRecipient(
  supabase: SupabaseClient,
  recipientRow: SignatureRecipientRow,
): Promise<void> {
  let { error: insertError } = await supabase
    .from("signature_recipients")
    .insert(recipientRow);
  if (insertError?.message?.includes("field_values")) {
    insertError = (
      await supabase
        .from("signature_recipients")
        .insert(omitColumns(recipientRow, ["field_values"]))
    ).error;
  }
  if (insertError?.message?.includes("signature_position")) {
    insertError = (
      await supabase
        .from("signature_recipients")
        .insert(
          omitColumns(recipientRow, ["signature_position", "field_values"]),
        )
    ).error;
  }
  if (insertError) {
    throw insertError;
  }
}
