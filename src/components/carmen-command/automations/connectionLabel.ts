import { asConfig } from "./carmenAutomationRows";

/** Same label shape as CarmenSessionConfig (StepConfigPanel) uses for connections. */
export function connectionLabel(c: {
  integration_type: string;
  display_name: string | null;
  instance_id: string | null;
  settings: unknown;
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
  return displayName ? `${providerLabel} — ${displayName}` : providerLabel;
}
