import { z } from "zod";

const connectionLabelSettingsSchema = z.object({
  display_name: z.unknown().optional(),
  phone_number: z.unknown().optional(),
  display_phone_number: z.unknown().optional(),
  instance_id: z.unknown().optional(),
});

/** A WhatsApp connection's label: provider, then its name or number, then who shared it. */
export function connectionLabel(c: {
  integration_type: string;
  display_name: string | null;
  instance_id: string | null;
  settings: unknown;
  shared_from_tenant_name?: string | null;
}): string {
  const settings = connectionLabelSettings(c.settings);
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

/** Read the identity fields of current and legacy stringified connection settings. */
function connectionLabelSettings(
  value: unknown,
): z.infer<typeof connectionLabelSettingsSchema> {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (error) {
      console.error("[whatsapp-connection] invalid legacy settings", error);
      return {};
    }
  }
  return connectionLabelSettingsSchema.safeParse(value).data ?? {};
}
