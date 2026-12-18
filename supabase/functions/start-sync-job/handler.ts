// start-sync-job: a signed-in user starts a ManyChat sync of the tenant's
// leads. Refuses when a sync is already running, answers early when no lead
// needs one, else creates the job and starts its first batch.
import { resolveStartRequest } from "./caller.ts";
import { corsHeaders, respond } from "./respond.ts";
import { resetSubscriberMarkers } from "./reset.ts";
import {
  countLeadsToSync,
  createSyncJob,
  findRunningJob,
  triggerFirstBatch,
} from "./sync-job.ts";

/** Answers one start-sync-job request. */
export async function handleStartSyncJob(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const start = await resolveStartRequest(req);
    if (start instanceof Response) {
      return start;
    }
    const { supabase, tenantId } = start;

    const existingJob = await findRunningJob(supabase, tenantId);
    if (existingJob) {
      return respond(
        { error: "A sync job is already running", jobId: existingJob.id },
        409,
      );
    }
    if (start.resetFirst) {
      await resetSubscriberMarkers(supabase, tenantId);
    }
    const totalLeads = await countLeadsToSync(supabase, tenantId);
    if (!totalLeads || totalLeads === 0) {
      return respond({
        success: true,
        message: "No leads to sync",
        jobId: null,
      });
    }
    const { data: job, error: jobError } = await createSyncJob(
      start,
      totalLeads,
    );
    if (jobError) {
      console.error("Failed to create job:", jobError);
      return respond(
        { error: "Failed to create sync job", details: jobError },
        500,
      );
    }
    triggerFirstBatch(start, job.id);
    return respond({
      success: true,
      jobId: job.id,
      totalLeads,
      message: "Sync job started. You can close this tab.",
    });
  } catch (error) {
    console.error("Start sync error:", error);
    return respond(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
