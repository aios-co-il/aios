/** The Unified.to calendar connection a request acts on. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/**
 * The connection the caller named, else the tenant's unified_calendar one;
 * null when the named connection is not one of the tenant's.
 */
export async function resolveConnectionId(
  supabase: SupabaseClient,
  tenant_id: string,
  explicit_connection_id: string | undefined,
): Promise<string | undefined | null> {
  if (explicit_connection_id) {
    const held = await tenantHasConnection(
      supabase,
      tenant_id,
      explicit_connection_id,
    );
    return held ? explicit_connection_id : null;
  }
  const { data: integrations, error: intError } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenant_id)
    .eq("integration_type", "unified_calendar")
    .limit(1);

  if (intError) {
    console.error("Error fetching calendar integration:", intError);
  }

  if (integrations && integrations.length > 0) {
    const settings = integrations[0].settings as Record<string, unknown>;
    return settings?.unified_connection_id as string;
  }
  return undefined;
}

/** Whether one of the tenant's integrations holds this Unified.to connection. */
async function tenantHasConnection(
  supabase: SupabaseClient,
  tenant_id: string,
  connectionId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenant_id);
  if (error) {
    throw new Error("Failed to check calendar connection");
  }
  return (data ?? []).some(
    (row) =>
      (row.settings as Record<string, unknown> | null)
        ?.unified_connection_id === connectionId,
  );
}

/** Where and how to call Unified.to for one connection. */
export type UnifiedCalendar = {
  baseUrl: string;
  headers: Record<string, string>;
};

/** The Unified.to calendar API of the connection, signed with the API key. */
export function unifiedCalendar(
  connectionId: string,
  unifiedApiKey: string,
): UnifiedCalendar {
  return {
    baseUrl: `https://api.unified.to/unified/calendar/${connectionId}`,
    headers: {
      Authorization: `Bearer ${unifiedApiKey}`,
      "Content-Type": "application/json",
    },
  };
}
