import { supabase } from "@/integrations/supabase/client";
import type { MakeSavedSettings } from "./makeTypes";

const UNIQUE_VIOLATION = "23505";

/** Turn the given integration row on with the new settings. */
async function updateRow(id: string, settings: MakeSavedSettings) {
  const { error } = await supabase
    .from("tenant_integrations")
    .update({
      settings: { ...settings },
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    throw error;
  }
}

/** Find the tenant's make_api row id, if there is one. */
async function findRowId(tenantId: string) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.id;
}

/**
 * Save the settings onto the tenant's make_api row: update the known row, else
 * the row found by lookup, else insert one, and on an insert race update the
 * row that won it.
 */
export async function saveMakeSettings(
  tenantId: string,
  existingId: string | undefined,
  settings: MakeSavedSettings,
) {
  if (existingId) {
    return updateRow(existingId, settings);
  }
  const foundId = await findRowId(tenantId);
  if (foundId) {
    return updateRow(foundId, settings);
  }
  const { error: insertError } = await supabase
    .from("tenant_integrations")
    .insert([
      {
        tenant_id: tenantId,
        integration_type: "make_api",
        settings: { ...settings },
        is_active: true,
      },
    ]);
  if (insertError?.code === UNIQUE_VIOLATION) {
    const winnerId = await findRowId(tenantId);
    if (!winnerId) {
      throw insertError;
    }
    return updateRow(winnerId, settings);
  }
  if (insertError) {
    throw insertError;
  }
}
