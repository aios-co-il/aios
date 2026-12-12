import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/** The client's contacts and who becomes the new org's owner. */
export async function loadOwnerContact(
  admin: SupabaseClient,
  client_id: string,
  // deno-lint-ignore no-explicit-any
  client: any,
  warnings: Array<string>,
) {
  const { data: contacts } = await admin
    .from("client_contacts")
    .select("contact_name, email, phone, is_primary")
    .eq("client_id", client_id)
    .order("is_primary", { ascending: false });

  const primaryContact = contacts?.[0];
  const ownerEmail =
    primaryContact?.email || client.contact_email || client.email;
  const ownerName =
    primaryContact?.contact_name || client.contact_name || client.name;

  if (!ownerEmail) {
    warnings.push("אין אימייל לאיש קשר ראשי — לא ייוצר owner אוטומטי.");
  }

  return { contacts, ownerEmail, ownerName };
}
