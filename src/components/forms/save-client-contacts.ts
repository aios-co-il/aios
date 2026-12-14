/**
 * Saves the extra contacts typed in the new-client form, after the client
 * itself was created. The client stays even when this fails (e.g. an SEO-only
 * creator may not add contacts to a non-SEO client), so the caller warns with
 * the names that were not saved instead of reporting success.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type NewClientContact = {
  contact_name: string;
  phone: string;
  email: string;
  role: string;
};

/** Inserts the contacts; returns the names of those not saved (all, on any error). */
export async function saveClientContacts(
  sb: Pick<SupabaseClient<Database>, "from">,
  tenantId: string,
  clientId: string,
  contacts: Array<NewClientContact>,
): Promise<Array<string>> {
  if (!contacts.length) {
    return [];
  }
  const { error } = await sb.from("client_contacts").insert(
    contacts.map((c) => ({
      client_id: clientId,
      tenant_id: tenantId,
      contact_name: c.contact_name,
      phone: c.phone || null,
      email: c.email || null,
      role: c.role || null,
    })),
  );
  if (error) {
    console.error("Client contacts not saved", { clientId, error });
    return contacts.map((c) => c.contact_name);
  }
  return [];
}
