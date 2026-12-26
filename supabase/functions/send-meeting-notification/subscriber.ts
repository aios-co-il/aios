// The tenant's ManyChat integration, read with the service role for a tenant
// the caller was checked for (signed-in users may not read api_key), and the
// lead's or client's subscriber id, read with the caller's own client.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The integration fields the notification uses. */
export interface ManychatIntegration {
  api_key: string | null;
  is_active: boolean | null;
  settings: unknown;
}

/** The tenant's ManyChat integration (null when it has none); throws on a failed read. */
export async function loadIntegration(
  admin: DbClient,
  tenantId: string,
): Promise<ManychatIntegration | null> {
  const { data: integration, error: integrationError } = await admin
    .from("tenant_integrations")
    .select("api_key, is_active, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .maybeSingle();
  if (integrationError) {
    throw integrationError;
  }
  return integration;
}

/** The lead's subscriber id, else the client's (the lead wins when both are sent). */
export async function subscriberIdOf(
  supabase: SupabaseClient,
  leadId: string | undefined,
  clientId: string | undefined,
): Promise<string | null | undefined> {
  if (leadId) {
    const { data: lead } = await supabase
      .from("leads")
      .select("manychat_subscriber_id")
      .eq("id", leadId)
      .maybeSingle();
    return lead?.manychat_subscriber_id;
  }
  if (clientId) {
    const { data: client } = await supabase
      .from("clients")
      .select("manychat_subscriber_id")
      .eq("id", clientId)
      .maybeSingle();
    return client?.manychat_subscriber_id;
  }
  return null;
}
