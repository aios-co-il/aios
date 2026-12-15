/**
 * Preview returns the form's leads straight from Facebook and writes nothing.
 * It returns lead data, so the caller must be able to see the integration
 * under RLS.
 */
import { userClient } from "../../_shared/supabase-clients.ts";
import { json } from "../responses.ts";

/** Null when the preview may run, else the 400/403 response to send. */
export async function previewDenied(
  req: Request,
  integrationId: string | undefined,
  formId: string | undefined,
): Promise<Response | null> {
  if (!integrationId || !formId) {
    return json(
      { error: "integration_id and form_id are required for preview" },
      400,
    );
  }
  const callerClient = userClient(req.headers.get("Authorization") ?? "");
  const { data: visible } = await callerClient
    .from("tenant_integrations")
    .select("id")
    .eq("id", integrationId)
    .maybeSingle();
  return visible ? null : json({ error: "Forbidden" }, 403);
}
