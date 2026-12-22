import { asConfig } from "@/components/carmen-command/automations/carmenAutomationRows";

/** A WhatsApp connection's label: provider, then its name or number, then who shared it. */
export function connectionLabel(c: {
  integration_type: string;
  display_name: string | null;
  instance_id: string | null;
  settings: unknown;
  shared_from_tenant_name?: string | null;
}): string {
  const settings = asConfig(c.settings);
  const displayName =
    c.display_name ||
    settings.display_name ||
    settings.phone_number ||
    settings.display_phone_number ||
    settings.instance_id ||
    c.instance_id;
  const providerLabel =
    c.integration_type === "manus_wa"
      ? "מאנוס"
      : c.integration_type === "meta_whatsapp"
        ? "Meta WhatsApp API"
        : "Green API";
  const sharedLabel = c.shared_from_tenant_name
    ? ` · משותף מ־${c.shared_from_tenant_name}`
    : "";
  const label = displayName
    ? `${providerLabel} — ${displayName}`
    : providerLabel;
  return `${label}${sharedLabel}`;
}
