import { refuseOutsider } from "../access/caller.ts";
import { type FbDb, type FbIntegration, jsonResponse } from "../context.ts";

/** The connection row by id if the user may act for its tenant, else the 404 or 403 to send. */
export async function loadIntegration(
  supabase: FbDb,
  integrationId: unknown,
  userId: string,
): Promise<FbIntegration | Response> {
  const { data: integration, error } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("id", integrationId)
    .single();
  if (error || !integration) {
    return jsonResponse({ error: "Integration not found" }, 404);
  }
  return (
    (await refuseOutsider(supabase, integration.tenant_id, userId)) ??
    integration
  );
}
