// The cron run: pass 1 polls every active facebook_lead_ads integration's
// mapped forms; pass 2 polls forms that only flow trigger steps name.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { syncCallerAllowed } from "./caller.ts";
import { syncFlowForm } from "./flow-form-sync.ts";
import { uncoveredFlowForms } from "./flow-forms.ts";
import { syncIntegration } from "./integration-sync.ts";
import { corsHeaders, type SyncContext } from "./sync-context.ts";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleCronSync(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!syncCallerAllowed(req)) {
    console.warn(
      "[cron-sync-facebook-leads] refused: caller is not the service role",
    );
    return json({ error: "unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    // Get all active facebook_lead_ads integrations
    const { data: integrations, error: intError } = await supabase
      .from("tenant_integrations")
      .select(
        "id, tenant_id, settings, api_key, shared_from_integration_id, last_sync_at",
      )
      .eq("integration_type", "facebook_lead_ads")
      .eq("is_active", true);

    if (intError) {
      console.error("Error fetching integrations:", intError);
      throw intError;
    }

    if (!integrations || integrations.length === 0) {
      return json({
        success: true,
        message: "No active integrations",
        synced: 0,
        skipped: 0,
      });
    }

    const ctx: SyncContext = {
      supabase,
      supabaseUrl,
      supabaseKey,
      totals: { synced: 0, skipped: 0, errors: [] },
    };
    for (const integration of integrations) {
      await syncIntegration(ctx, integration);
    }

    // ========== PASS 2: Flow-based form scanning ==========
    const flowForms = await uncoveredFlowForms(supabase, integrations);
    for (const info of flowForms.values()) {
      await syncFlowForm(ctx, info);
    }

    const { totals } = ctx;
    return json({
      success: true,
      synced: totals.synced,
      skipped: totals.skipped,
      errors: totals.errors.length > 0 ? totals.errors : undefined,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("❌ Fatal error in cron sync:", error);
    return json({ success: false, error: errorMessage }, 500);
  }
}
