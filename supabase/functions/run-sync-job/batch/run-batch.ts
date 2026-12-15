// One run's batch: sync leads one at a time until none remain, the job is
// stopped, or the run hits its lead or time budget (edge functions are cut
// off around 30s, so the next run picks up where this one stopped).
import { readJobStatus } from "../job.ts";
import { type Progress, saveProgress } from "./progress.ts";
import { type JobLead, type ManyChatTarget, syncLead } from "./sync-lead.ts";

const MAX_RUNTIME_MS = 25_000; // keep a safety margin under common 30s limits

/** The job a batch runs for. */
export type BatchJob = {
  id: string;
  tenantId: string;
  batchSize: number;
  delayMs: number;
};

/** Syncs leads into `progress` until a stop condition. */
export async function runBatch(
  supabase: any,
  job: BatchJob,
  target: ManyChatTarget,
  progress: Progress,
): Promise<void> {
  const startedAtMs = Date.now();
  let processedThisRun = 0;

  while (true) {
    if (Date.now() - startedAtMs > MAX_RUNTIME_MS) {
      break;
    }
    if (processedThisRun >= job.batchSize) {
      break;
    }
    // The user may have stopped the job meanwhile.
    const status = await readJobStatus(supabase, job.id);
    if (status === "stopped" || status === "failed") {
      break;
    }

    const lead = await nextLead(supabase, job.tenantId);
    if (!lead) {
      break;
    }
    const leadName = lead.contact_name || lead.company_name || "Unknown";
    const { subscriberId, wasSkipped, errorMessage } = await syncLead(
      supabase,
      target,
      lead,
    );

    if (wasSkipped) {
      progress.failedTotal++;
      progress.conflictsTotal++;
    } else {
      progress.processedTotal++;
    }
    processedThisRun++;
    progress.allResults.push({
      leadId: lead.id,
      leadName,
      success: !wasSkipped,
      subscriberId: wasSkipped ? undefined : subscriberId || undefined,
      error: errorMessage || undefined,
      skipped: wasSkipped,
    });
    if (progress.allResults.length > 50) {
      progress.allResults.shift();
    }

    const remainingCount = await saveProgress(supabase, job, progress);
    if (!remainingCount || remainingCount === 0) {
      break;
    }
    await new Promise((r) => setTimeout(r, job.delayMs));
  }
}

/** One lead of the tenant without a subscriber, with a phone. */
async function nextLead(
  supabase: any,
  tenantId: string,
): Promise<JobLead | null> {
  const { data: leads } = await supabase
    .from("leads")
    .select("id, contact_name, phone, email, company_name")
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null)
    .limit(1);
  if (!leads || leads.length === 0) {
    return null;
  }
  return leads[0];
}
