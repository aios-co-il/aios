import { syncLead, type GraphLead } from "./lead.ts";
import type { FormMapping } from "./lead-record.ts";
import type { SyncRun } from "./run.ts";

/** One form's leads created after the run's since time, or null after recording the Graph error. */
async function fetchFormLeads(
  run: SyncRun,
  accessToken: string,
  formId: string,
): Promise<Array<GraphLead> | null> {
  const leadsUrl = `https://graph.facebook.com/v21.0/${formId}/leads?access_token=${accessToken}&filtering=[{"field":"time_created","operator":"GREATER_THAN","value":${run.sinceSec}}]&limit=500`;

  const leadsResponse = await fetch(leadsUrl);
  const leadsData = await leadsResponse.json();

  if (leadsData.error) {
    console.error("Facebook API error for form", formId, ":", leadsData.error);
    run.errors.push(`Form ${formId}: ${leadsData.error.message}`);
    return null;
  }
  return leadsData.data || [];
}

/** Pulls one form's new leads and saves (or, in a preview, lists) each. */
export async function syncForm(
  run: SyncRun,
  tenantId: string,
  accessToken: string,
  formId: string,
  formMapping: FormMapping,
): Promise<void> {
  const leads = await fetchFormLeads(run, accessToken, formId);
  for (const lead of leads ?? []) {
    await syncLead(run, tenantId, formId, formMapping, lead);
  }
}
