import type { Db } from "./clients.ts";

/** The PATCH body fields a table update reads. */
export type TablePatch = {
  table_id?: string;
  name?: unknown;
  slug?: unknown;
  description?: unknown;
  icon?: unknown;
  category?: unknown;
  integration_settings?: Record<string, unknown>;
  campaign_active?: unknown;
  agency_id?: string | null;
  client_id?: string | null;
};

/** Reads the PATCH body, accepting camelCase ids. */
export function readTablePatch(body: Record<string, unknown>): TablePatch {
  return {
    ...body,
    table_id: (body.table_id ?? body.tableId) as string | undefined,
    agency_id: (body.agency_id ?? body.agencyId) as string | null | undefined,
    client_id: (body.client_id ?? body.clientId) as string | null | undefined,
  };
}

/**
 * The row update for a PATCH: each given field, the integration settings
 * merged over the stored ones, and client_id kept in sync with
 * integration_settings.clientId in both directions.
 */
export async function buildUpdateData(
  supabase: Db,
  patch: TablePatch,
): Promise<Record<string, unknown>> {
  const { client_id, integration_settings } = patch;
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.name) {
    updateData.name = patch.name;
  }
  if (patch.slug) {
    updateData.slug = patch.slug;
  }
  for (const key of ["description", "icon", "category"] as const) {
    if (patch[key] !== undefined) {
      updateData[key] = patch[key];
    }
  }
  if (patch.agency_id !== undefined) {
    updateData.agency_id = patch.agency_id || null;
  }
  if (client_id !== undefined) {
    updateData.client_id = client_id || null;
  }
  if (patch.campaign_active !== undefined) {
    updateData.campaign_active = !!patch.campaign_active;
  }

  let existingSettings: Record<string, unknown> = {};
  if (integration_settings !== undefined || client_id !== undefined) {
    const { data: existingTable } = await supabase
      .from("crm_tables")
      .select("integration_settings")
      .eq("id", patch.table_id)
      .single();
    existingSettings = existingTable?.integration_settings || {};
  }
  if (integration_settings !== undefined) {
    updateData.integration_settings = {
      ...existingSettings,
      ...integration_settings,
    };
  }

  if (client_id !== undefined && client_id) {
    updateData.integration_settings = {
      ...((updateData.integration_settings as Record<string, unknown>) ||
        existingSettings),
      clientId: client_id,
    };
  } else if (client_id === undefined && updateData.integration_settings) {
    const settings = updateData.integration_settings as Record<string, unknown>;
    const settingsClientId = settings.clientId ?? settings.client_id;
    if (typeof settingsClientId === "string" && settingsClientId) {
      updateData.client_id = settingsClientId;
    }
  }
  return updateData;
}
