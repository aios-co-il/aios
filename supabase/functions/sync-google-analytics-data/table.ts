import type { Json } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** A JSON object column. */
export type JsonObject = { [key: string]: Json | undefined };

/** A GA table and the connection and property its settings name. */
export type GaTable = {
  id: string;
  tenantId: string;
  agencyId: string | null;
  /** integration_settings as stored, kept whole when the sync writes it back. */
  settings: JsonObject | null;
  integrationId: string;
  /** The property as stored, with or without its `properties/` prefix. */
  propertyIdRaw: string;
  propertyId: string;
};

/** The table `tableId`, or an error when it or its GA settings are missing. */
export async function loadTable(
  supabase: DbClient,
  tableId: string,
): Promise<GaTable> {
  const { data: table, error: tableError } = await supabase
    .from("crm_tables")
    .select("*")
    .eq("id", tableId)
    .single();

  if (tableError || !table) {
    throw new Error("Table not found");
  }

  const settings = isJsonObject(table.integration_settings)
    ? table.integration_settings
    : null;
  // Support both integrationId and integration_id
  const integrationId = settings?.integrationId || settings?.integration_id;
  const propertyIdRaw = settings?.propertyId || settings?.property_id;

  if (
    !integrationId ||
    !propertyIdRaw ||
    typeof integrationId !== "string" ||
    typeof propertyIdRaw !== "string"
  ) {
    throw new Error(
      "Missing integration settings: integrationId=" +
        integrationId +
        ", propertyId=" +
        propertyIdRaw,
    );
  }

  return {
    id: table.id,
    tenantId: table.tenant_id,
    agencyId: table.agency_id,
    settings,
    integrationId,
    propertyIdRaw,
    // Format property ID (remove 'properties/' prefix if present)
    propertyId: propertyIdRaw.replace("properties/", ""),
  };
}

/** True for a JSON object (not null, not an array). */
export function isJsonObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
