import { splitContactName } from "../signatureContactUtils";
import type { ClientContactRow, ContactOption } from "./contactPickerTypes";

type ClientRow = {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
};

/** Each client's primary contact, then its extra contacts that have an email. */
export function clientOptionRows(
  clients: Array<ClientRow>,
  contactsByClient: Record<string, Array<ClientContactRow>>,
): Array<ContactOption> {
  const result: Array<ContactOption> = [];

  for (const client of clients) {
    const clientLabel = client.name;
    const primaryName = client.contact_name || client.name;
    if (client.email || client.phone || client.name) {
      const { firstName, lastName } = splitContactName(primaryName);
      result.push({
        key: `client:${client.id}:primary`,
        name: primaryName,
        email: client.email || "",
        phone: client.phone || undefined,
        firstName,
        lastName: lastName || (client.contact_name ? client.name : undefined),
        sourceLabel: `לקוח: ${clientLabel}`,
        clientId: client.id,
        companyName: client.name,
      });
    }

    for (const sc of contactsByClient[client.id] || []) {
      if (!sc.email) {
        continue;
      }
      const { firstName, lastName } = splitContactName(sc.contact_name);
      result.push({
        key: `client_contact:${sc.id}`,
        name: sc.contact_name,
        email: sc.email,
        phone: sc.phone || undefined,
        firstName,
        lastName,
        sourceLabel: `לקוח: ${clientLabel}${sc.role ? ` · ${sc.role}` : ""}`,
        clientId: client.id,
      });
    }
  }

  return result;
}
