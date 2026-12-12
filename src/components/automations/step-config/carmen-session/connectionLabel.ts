import type { CarmenWaConnection } from "./types";

interface ConnectionSettings {
  display_name?: string;
  phone_number?: string;
  display_phone_number?: string;
  instance_id?: string;
}

/** "<provider> — <name>", plus the sharing tenant for a shared connection. */
export function carmenConnectionLabel(connection: CarmenWaConnection): string {
  const settings = connection.settings as ConnectionSettings | null;
  const displayName =
    connection.display_name ||
    settings?.display_name ||
    settings?.phone_number ||
    settings?.display_phone_number ||
    settings?.instance_id ||
    connection.instance_id;
  const providerLabel =
    connection.integration_type === "manus_wa"
      ? "מאנוס"
      : connection.integration_type === "meta_whatsapp"
        ? "Meta WhatsApp API"
        : "Green API";
  const sharedLabel = connection.shared_from_tenant_name
    ? ` · משותף מ־${connection.shared_from_tenant_name}`
    : "";
  return `${providerLabel} — ${displayName}${sharedLabel}`;
}
