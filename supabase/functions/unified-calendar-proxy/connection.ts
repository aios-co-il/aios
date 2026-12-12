/** The Unified.to calendar connection a request acts on. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The connection the caller named, else the tenant's unified_calendar one. */
export async function resolveConnectionId(
  supabase: SupabaseClient,
  tenant_id: string,
  explicit_connection_id: string | undefined,
): Promise<string | undefined> {
  let connectionId = explicit_connection_id;
  if (!connectionId) {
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
      connectionId = settings?.unified_connection_id as string;
    }
  }
  return connectionId;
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
