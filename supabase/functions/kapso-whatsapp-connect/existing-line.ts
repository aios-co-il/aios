// The organization's existing line for a Kapso number, read before it is
// saved again (save-line.ts).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { type Caller, ConnectRefusal } from "./contract.ts";
import { assertCanEditLine } from "./line-access.ts";

export type ExistingLine = { id: string; kapsoWebhookId: string | null };

/**
 * The organization's line for this number, if any. A number Kapso already
 * connected for another organization is refused; settings are only read
 * within the caller's own tenant, since users can edit them.
 */
export async function existingLine(
  admin: SupabaseClient,
  phoneNumberId: string,
  caller: Caller,
): Promise<ExistingLine | null> {
  const { data: kapsoLine, error: kapsoError } = await admin
    .from("kapso_whatsapp_lines")
    .select("integration_id,tenant_id,kapso_webhook_id")
    .eq("phone_number_id", phoneNumberId)
    .maybeSingle();
  if (kapsoError) {
    throw kapsoError;
  }
  if (kapsoLine && kapsoLine.tenant_id !== caller.tenantId) {
    throw new ConnectRefusal(409, "number_connected_to_another_organization");
  }
  if (kapsoLine) {
    await assertCanEditLine(admin, kapsoLine.integration_id, caller);
    return {
      id: kapsoLine.integration_id,
      kapsoWebhookId: kapsoLine.kapso_webhook_id,
    };
  }

  const { data: ownLine, error: ownError } = await admin
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", caller.tenantId)
    .eq("integration_type", "meta_whatsapp")
    .filter("settings->>phone_number_id", "eq", phoneNumberId)
    .limit(1)
    .maybeSingle();
  if (ownError) {
    throw ownError;
  }
  if (ownLine) {
    // Converting a working direct-Meta line would drop its token and access
    // settings; the organization disconnects it first.
    throw new ConnectRefusal(409, "number_connected_directly");
  }
  return null;
}
