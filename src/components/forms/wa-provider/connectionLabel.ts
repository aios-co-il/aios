import { z } from "zod";

/**
 * A connection's name in the picker (its display name, instance or
 * connection name, owner, or provider) and the last 4 characters of its
 * instance id, or "".
 */
export function connectionLabel(i: WaIntegration): {
  name: string | number | boolean;
  idShort: string;
} {
  const settings = connectionSettings.parse(i.settings);
  const idShort =
    settings.idInstance?.slice(-4) ||
    settings.instance_id?.slice(-4) ||
    settings.instanceId?.slice(-4) ||
    "";
  const providerLabel =
    i.integration_type === "manus_wa" ? "Manus" : "Green API";
  const name =
    (i.display_name && String(i.display_name).trim()) ||
    settings.instance_name ||
    settings.connection_name ||
    i.owner_name ||
    providerLabel;
  return { name, idShort };
}

const optionalText = z.string().optional().catch(undefined);

const optionalLabel = z
  .union([z.string(), z.number(), z.boolean()])
  .optional()
  .catch(undefined);

const connectionSettings = z
  .object({
    idInstance: optionalText,
    instance_id: optionalText,
    instanceId: optionalText,
    instance_name: optionalLabel,
    connection_name: optionalLabel,
  })
  .catch({});

/** A WhatsApp connection row as the picker lists it. */
export interface WaIntegration {
  id: string;
  integration_type: string;
  settings?: unknown;
  display_name?: string | null;
  owner_name?: string | null;
}
