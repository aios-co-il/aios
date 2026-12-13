/** A WhatsApp connection row as the picker lists it. */
export interface WaIntegration {
  id: string;
  integration_type: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- provider settings JSON differs per provider
  settings?: any;
  display_name?: string | null;
  owner_name?: string | null;
}

/**
 * A connection's name in the picker (its display name, instance or
 * connection name, owner, or provider) and the last 4 characters of its
 * instance id, or "".
 */
export function connectionLabel(i: WaIntegration): {
  name: string;
  idShort: string;
} {
  const idShort =
    i.settings?.idInstance?.slice(-4) ||
    i.settings?.instance_id?.slice(-4) ||
    i.settings?.instanceId?.slice(-4) ||
    "";
  const providerLabel =
    i.integration_type === "manus_wa" ? "Manus" : "Green API";
  const name =
    (i.display_name && String(i.display_name).trim()) ||
    i.settings?.instance_name ||
    i.settings?.connection_name ||
    i.owner_name ||
    providerLabel;
  return { name, idShort };
}
