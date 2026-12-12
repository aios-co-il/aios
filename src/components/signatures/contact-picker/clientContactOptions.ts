import { supabase } from "@/integrations/supabase/client";
import { clientOptionRows } from "./clientOptionRows";
import type { ClientContactRow, ContactOption } from "./contactPickerTypes";

/** The tenant's clients (up to 500) and their contacts as pickable contacts. */
export async function fetchClientContactOptions(
  tenantId: string,
): Promise<Array<ContactOption>> {
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("id, name, contact_name, email, phone")
    .eq("tenant_id", tenantId)
    .order("name")
    .limit(500);
  if (clientsError) {
    throw clientsError;
  }

  const clientIds = (clients || []).map((c) => c.id);
  const contactsByClient: Record<string, Array<ClientContactRow>> = {};

  if (clientIds.length > 0) {
    const { data: subContacts, error: subError } = await supabase
      .from("client_contacts")
      .select("id, client_id, contact_name, email, phone, role")
      .eq("tenant_id", tenantId)
      .in("client_id", clientIds);
    if (subError) {
      throw subError;
    }
    for (const sc of subContacts || []) {
      if (!contactsByClient[sc.client_id]) {
        contactsByClient[sc.client_id] = [];
      }
      contactsByClient[sc.client_id].push(sc);
    }
  }

  return clientOptionRows(clients || [], contactsByClient);
}
