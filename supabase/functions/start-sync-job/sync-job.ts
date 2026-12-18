// The tenant's ManyChat sync job: the running-job check, the lead count, the
// job row and the first run-sync-job batch.
import type { StartClient, StartRequest } from "./caller.ts";

/** The tenant's pending or running ManyChat sync job, if any. */
export async function findRunningJob(supabase: StartClient, tenantId: string) {
  const { data } = await supabase
    .from("sync_jobs")
    .select("id, status")
    .eq("tenant_id", tenantId)
    .eq("job_type", "manychat_sync")
    .in("status", ["pending", "running"])
    .maybeSingle();
  return data;
}

/** How many of the tenant's leads have a phone and no subscriber yet. */
export async function countLeadsToSync(
  supabase: StartClient,
  tenantId: string,
): Promise<number | null> {
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null);
  return count;
}

/** Inserts the pending job row for `totalLeads` leads. */
export async function createSyncJob(start: StartRequest, totalLeads: number) {
  return await start.supabase
    .from("sync_jobs")
    .insert({
      tenant_id: start.tenantId,
      job_type: "manychat_sync",
      status: "pending",
      progress: {
        processed: 0,
        failed: 0,
        remaining: totalLeads,
        conflicts: 0,
        total: totalLeads,
        results: [],
      },
      settings: {
        tagId: start.tagId,
        delayMs: 1000,
      },
    })
    .select()
    .single();
}

/** Starts the first run-sync-job batch without waiting for it. */
export function triggerFirstBatch(start: StartRequest, jobId: unknown): void {
  fetch(`${start.supabaseUrl}/functions/v1/run-sync-job`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${start.serviceKey}`,
    },
    body: JSON.stringify({ jobId }),
  }).catch((err) => {
    console.error("Failed to trigger run-sync-job:", err);
  });
}
