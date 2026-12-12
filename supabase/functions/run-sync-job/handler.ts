// run-sync-job: links a tenant's leads to ManyChat subscribers in small
// batches; each run starts the next until no lead remains (start-sync-job
// starts the first, stop-sync-job stops the job).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { savedProgress } from "./batch/progress.ts";
import { runBatch } from "./batch/run-batch.ts";
import { runCallerAllowed } from "./caller.ts";
import { finishRun } from "./finish.ts";
import { isFreshRunning, loadJob, markRunning } from "./job.ts";
import { getPhoneNumberFieldId } from "./manychat/phone-field.ts";
import { corsHeaders, json } from "./respond.ts";

const DEFAULT_BATCH_SIZE = 20;

/** Runs one batch of the job named in the body. */
export async function handleRunSyncJob(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!runCallerAllowed(req)) {
    console.warn("[run-sync-job] refused: caller is not the service role");
    return json({ error: "unauthorized" }, 401);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { jobId } = await req.json();
    if (!jobId) {
      return json({ error: "Missing jobId" }, 400);
    }
    const job = await loadJob(supabase, jobId);
    if (!job) {
      return json({ error: "Job not found" }, 404);
    }
    if (["stopped", "completed", "failed"].includes(job.status)) {
      return json({ success: true, message: `Job is ${job.status}` });
    }
    // A run started by the previous run (service key) always continues;
    // anyone else gets "already running" while another runner is active.
    const authHeader = req.headers.get("Authorization") || "";
    const isInternalServiceCall = authHeader === `Bearer ${supabaseServiceKey}`;
    if (isFreshRunning(job) && !isInternalServiceCall) {
      return json({ success: true, message: "Job already running" });
    }
    await markRunning(supabase, job, jobId);

    const tenantId = job.tenant_id;
    // Read before the integration lookup: a job without settings fails here.
    const settings = job.settings as { tagId?: number; delayMs?: number };
    const tagId = settings.tagId || 79380109;
    const batchJob = {
      id: jobId,
      tenantId,
      batchSize: (job.settings as any)?.batchSize ?? DEFAULT_BATCH_SIZE,
      delayMs: settings.delayMs || 1000,
    };
    const integration = await manychatIntegration(supabase, tenantId);
    if (!integration?.api_key || !integration.is_active) {
      await supabase
        .from("sync_jobs")
        .update({
          status: "failed",
          error_message: "ManyChat integration not found or inactive",
        })
        .eq("id", jobId);
      return json({ error: "ManyChat integration not found" }, 400);
    }

    const apiKey = integration.api_key;
    const target = {
      apiKey,
      phoneFieldId: await getPhoneNumberFieldId(apiKey, supabase, tenantId),
      tagId,
    };
    const progress = savedProgress(job);
    await runBatch(supabase, batchJob, target, progress);
    return await finishRun(supabase, batchJob, progress, {
      url: supabaseUrl,
      key: supabaseServiceKey,
    });
  } catch (error) {
    console.error("Run sync job error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}

/** The tenant's ManyChat integration row. */
async function manychatIntegration(supabase: any, tenantId: string) {
  const { data: integration } = await supabase
    .from("tenant_integrations")
    .select("api_key, is_active, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .single();
  return integration;
}
