import { isRecord } from "../../_shared/ads-sync/is-record.ts";
import { withGoogleTokens } from "../../_shared/google-oauth/integration-tokens.ts";
import {
  type DbClient,
  serviceClient,
} from "../../_shared/supabase-clients.ts";
import type { GaTable } from "../table.ts";
import type { GaIntegration } from "./stored-connection.ts";

/**
 * Every active GA connection to try for the property, in order: the stored
 * one, then other connections (the table's tenant first) that list the
 * property, then the rest. Org members connect GA with several Google
 * accounts, and only some of them can read a given property.
 */
export async function candidateConnections(
  supabase: DbClient,
  table: GaTable,
  stored: GaIntegration,
): Promise<Array<GaIntegration>> {
  const { data: storedRows } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("integration_type", "google_analytics")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  const rows = await withGoogleTokens(serviceClient(), storedRows ?? []);

  const sameTenant = rows.filter((r) => r.tenant_id === table.tenantId);
  const others = rows.filter((r) => r.tenant_id !== table.tenantId);
  const ordered = [...sameTenant, ...others].filter((r) => r.id !== stored.id);

  const listed = ordered.filter((r) => listsProperty(r, table));
  const rest = ordered.filter((r) => !listsProperty(r, table));
  // Preferred first, then those listing the property, then remaining tokens.
  return [stored, ...listed, ...rest];
}

/** True when the connection's available_properties include the table's property. */
function listsProperty(integration: GaIntegration, table: GaTable): boolean {
  const preferredNorm = table.propertyIdRaw.startsWith("properties/")
    ? table.propertyIdRaw
    : `properties/${table.propertyId}`;
  const props = settingsField(integration.settings, "available_properties");
  if (!Array.isArray(props)) {
    return false;
  }
  return props.some((p) => {
    const id =
      typeof p === "string"
        ? p
        : settingsField(p, "id") ||
          settingsField(p, "propertyId") ||
          settingsField(p, "property_id");
    return (
      id === preferredNorm ||
      id === table.propertyId ||
      id === `properties/${table.propertyId}`
    );
  });
}

/** One field of a JSON object, undefined for anything else. */
function settingsField(value: unknown, key: string): unknown {
  return isRecord(value) ? value[key] : undefined;
}
