import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Database } from "../_shared/database.types.ts";

type PaymentLinkInsert =
  Database["public"]["Tables"]["payment_links"]["Insert"];

/**
 * Records the created page and returns the row id. A failed write is logged
 * and gives null, because the Sumit page already exists.
 */
export async function savePaymentLink(
  supabase: DbClient,
  row: PaymentLinkInsert,
): Promise<string | null> {
  const { data: paymentLink, error: saveError } = await supabase
    .from("payment_links")
    .insert(row)
    .select()
    .single();

  if (saveError) {
    console.error("Error saving payment link:", saveError);
  }
  return paymentLink?.id ?? null;
}
