/**
 * Saves the extra contacts typed in the new-client form, after the client
 * itself was created. The client stays even when this fails (e.g. an SEO-only
 * creator may not add contacts to a non-SEO client), so the form warns with
 * the names that were not saved instead of reporting success.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

export type NewClientContact = {
  contact_name: string;
  phone: string;
  email: string;
  role: string;
};

/** Long enough to copy the names of contacts that were not saved. */
const UNSAVED_CONTACTS_TOAST_MS = 15_000;

/** Inserts the contacts; returns the names of those not saved (all, on any error). */
export async function saveClientContacts(
  sb: Pick<SupabaseClient<Database>, "from">,
  target: {
    tenantId: string;
    clientId: string | null;
    contacts: Array<NewClientContact>;
  },
): Promise<Array<string>> {
  const { tenantId, clientId, contacts } = target;
  if (!clientId || !contacts.length) {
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

/** Success, or a warning naming the contacts the user must add from the client card. */
export function announceNewClient(unsavedContacts: Array<string>): void {
  if (!unsavedContacts.length) {
    toast.success("הלקוח נוסף בהצלחה");
    return;
  }
  toast.warning(
    `הלקוח נוסף, אבל אנשי הקשר הנוספים לא נשמרו: ${unsavedContacts.join(", ")}. יש להוסיף אותם מכרטיס הלקוח.`,
    { duration: UNSAVED_CONTACTS_TOAST_MS },
  );
}
