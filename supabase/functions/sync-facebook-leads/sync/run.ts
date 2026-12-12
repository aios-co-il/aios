import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { LeadActionStep } from "../form-lead-steps.ts";

/** A lead a preview returns instead of saving it. */
export type PreviewLead = {
  leadgen_id: string;
  form_id: string;
  created_time: string;
  field_data: Record<string, string>;
};

/** One request's sync: its inputs and the totals it reports. */
export type SyncRun = {
  db: DbClient;
  preview: boolean;
  formId: string | undefined;
  sinceSec: number;
  synced: number;
  skipped: number;
  leadActionsApplied: number;
  errors: Array<string>;
  previewLeads: Array<PreviewLead>;
  /** Each form's flow lead actions, loaded once per sync. */
  formLeadSteps: Map<string, Promise<Array<LeadActionStep>>>;
};

/** A run with zeroed totals. */
export function newRun(
  db: DbClient,
  preview: boolean,
  formId: string | undefined,
  sinceSec: number,
): SyncRun {
  return {
    db,
    preview,
    formId,
    sinceSec,
    synced: 0,
    skipped: 0,
    leadActionsApplied: 0,
    errors: [],
    previewLeads: [],
    formLeadSteps: new Map(),
  };
}

/** The 200 body the sync answers. */
export function runSummary(run: SyncRun): Record<string, unknown> {
  return {
    success: true,
    synced: run.synced,
    skipped: run.skipped,
    lead_actions_applied: run.leadActionsApplied,
    ...(run.preview ? { leads: run.previewLeads } : {}),
    errors: run.errors.length > 0 ? run.errors : undefined,
  };
}
