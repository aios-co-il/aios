import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/** Prefer the client record email, then primary contact, then legacy contact_email. */
export function resolveOwnerEmail(
  client: { email?: string | null; contact_email?: string | null },
  primaryContact: { email?: string | null } | null | undefined,
): string | null | undefined {
  const direct = client.email?.trim();
  if (direct) {
    return direct;
  }
  return primaryContact?.email || client.contact_email || null;
}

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
  const ownerEmail = resolveOwnerEmail(client, primaryContact);
  const ownerName =
    primaryContact?.contact_name || client.contact_name || client.name;

  if (!ownerEmail) {
    warnings.push("אין אימייל לאיש קשר ראשי — לא ייוצר owner אוטומטי.");
  }

  return { contacts, ownerEmail, ownerName };
}
