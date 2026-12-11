import { type FbDb, type FbIntegration, jsonResponse } from "../context.ts";

/** The connection row by id, or the 404 response to send. */
export async function loadIntegration(
  supabase: FbDb,
  integrationId: unknown,
): Promise<FbIntegration | Response> {
  const { data: integration, error } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("id", integrationId)
    .single();
  if (error || !integration) {
    return jsonResponse({ error: "Integration not found" }, 404);
  }
  return integration;
}
