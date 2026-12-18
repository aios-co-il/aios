import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fetchFirstActiveLeadStageKey } from "./lead-pipeline-stage.ts";

type ArchivedLead = {
  archived_at?: string | null;
  status?: string | null;
};

/** True when status is not an active pipeline stage for the tenant. */
async function statusNeedsPipelineRepair(
  supabase: SupabaseClient,
  tenantId: string,
  status: string | null | undefined,
): Promise<boolean> {
  if (!status) {
    return true;
  }

  const { data: row } = await supabase
    .from("lead_pipeline_stages")
    .select("stage_key")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .eq("stage_key", status)
    .maybeSingle();

  return !row;
}

/**
 * Restores an archived lead when a new inbound contact matches its phone/email.
 * Invalid pipeline statuses are moved to the first active stage when one exists.
 */
export async function unarchiveExistingLead(
  supabase: SupabaseClient,
  tenantId: string,
  existing: ArchivedLead | null | undefined,
  updates: Record<string, unknown>,
): Promise<boolean> {
  if (!existing?.archived_at) {
    return false;
  }

  updates.archived_at = null;
  updates.archived_by = null;

  if (await statusNeedsPipelineRepair(supabase, tenantId, existing.status)) {
    const firstStage = await fetchFirstActiveLeadStageKey(supabase, tenantId);
    if (firstStage.ok) {
      updates.status = firstStage.stageKey;
    } else if (firstStage.reason === "query_failed") {
      console.error(
        "unarchiveExistingLead: could not load pipeline stages",
        firstStage.error,
      );
    }
  }

  return true;
}
