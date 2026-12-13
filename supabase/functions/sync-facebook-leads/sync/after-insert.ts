import {
  applyLeadActionSteps,
  loadFormLeadActionSteps,
} from "../form-flow-lead-actions.ts";
import type { SyncRun } from "./run.ts";

/** Links every sales person of the form to the new lead (lead_sales_people); a failure is only logged. */
export async function linkSalesPeople(
  run: SyncRun,
  tenantId: string,
  leadId: string,
  salesPersonIds: Array<string>,
): Promise<void> {
  if (salesPersonIds.length === 0) {
    return;
  }
  const { error: junctionError } = await run.db
    .from("lead_sales_people")
    .insert(
      salesPersonIds.map((spId) => ({
        lead_id: leadId,
        sales_person_id: spId,
        tenant_id: tenantId,
      })),
    );
  if (junctionError) {
    console.error("Error inserting lead_sales_people:", junctionError);
  }
}

/** Attaches the form's tag to the new lead as the system user; a failure is only logged. */
export async function applyFormTag(
  run: SyncRun,
  tenantId: string,
  leadId: string,
  tagId: string | undefined,
): Promise<void> {
  if (!tagId) {
    return;
  }
  const { error: tagError } = await run.db.from("chat_contact_tags").insert({
    tag_id: tagId,
    lead_id: leadId,
    tenant_id: tenantId,
    user_id: "00000000-0000-0000-0000-000000000000", // System user placeholder
  });
  if (tagError) {
    console.error("Error applying tag to lead:", tagError);
  }
}

/** Runs the form's flow lead actions on the new lead, counting successes and recording failures. */
export async function runFormLeadActions(
  run: SyncRun,
  tenantId: string,
  formId: string,
  leadgenId: string,
  leadId: string,
): Promise<void> {
  try {
    const stepsKey = `${tenantId}:${formId}`;
    if (!run.formLeadSteps.has(stepsKey)) {
      run.formLeadSteps.set(
        stepsKey,
        loadFormLeadActionSteps(run.db, tenantId, formId),
      );
    }
    const outcomes = await applyLeadActionSteps(
      run.db,
      tenantId,
      (await run.formLeadSteps.get(stepsKey)) ?? [],
      leadId,
    );
    for (const outcome of outcomes) {
      if (outcome.error) {
        run.errors.push(
          `Lead ${leadgenId}: flow step ${outcome.step_id}: ${outcome.error}`,
        );
      } else {
        run.leadActionsApplied++;
      }
    }
  } catch (flowError) {
    const message =
      flowError instanceof Error ? flowError.message : String(flowError);
    console.error("Error applying flow lead actions:", message);
    run.errors.push(`Lead ${leadgenId}: flow lead actions: ${message}`);
  }
}
