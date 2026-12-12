import { serviceClient } from "../_shared/supabase-clients.ts";
import { requestCallerDenied } from "./caller-access.ts";
import { corsHeaders } from "./cors.ts";
import { loadIntegrations } from "./integrations/load.ts";
import { previewDenied } from "./request/preview-access.ts";
import { json } from "./responses.ts";
import { sinceSeconds } from "./since.ts";
import { syncIntegration } from "./sync/integration.ts";
import { newRun, runSummary } from "./sync/run.ts";

/** The checks before a sync: tenant_id, the caller's access, and preview's own rules. */
async function requestDenied(
  req: Request,
  db: ReturnType<typeof serviceClient>,
  body: Record<string, any>,
): Promise<Response | null> {
  if (!body.tenant_id) {
    return json({ error: "tenant_id is required" }, 400);
  }
  const refusal = await requestCallerDenied(
    req,
    db,
    body.tenant_id,
    body.integration_id,
  );
  if (refusal) {
    return refusal;
  }
  return body.preview
    ? await previewDenied(req, body.integration_id, body.form_id)
    : null;
}

/**
 * Pulls Facebook Lead Ads leads into CRM leads for a tenant, or with
 * `preview` returns them without saving. Body: tenant_id, and optionally
 * integration_id, form_id, since_date or days.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = serviceClient();
    const body = await req.json();
    const denied = await requestDenied(req, supabase, body);
    if (denied) {
      return denied;
    }

    const { data: integrations, error: intError } = await loadIntegrations(
      supabase,
      body.tenant_id,
      body.integration_id,
    );
    if (intError) {
      console.error("Error fetching integrations:", intError);
      return json({ error: "Failed to fetch integrations" }, 500);
    }
    if (!integrations || integrations.length === 0) {
      return json({ error: "No Facebook integrations found", synced: 0 }, 200);
    }

    const run = newRun(
      supabase,
      !!body.preview,
      body.form_id,
      sinceSeconds(body.since_date, body.days),
    );
    for (const integration of integrations) {
      await syncIntegration(run, integration);
    }
    return json(runSummary(run), 200);
  } catch (error) {
    console.error("Error in sync-facebook-leads:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
