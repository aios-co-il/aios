import { formLeadFields } from "../form-field-mappings.ts";
import {
  applyFormTag,
  linkSalesPeople,
  runFormLeadActions,
} from "./after-insert.ts";
import { isDuplicateLead } from "./duplicate.ts";
import {
  type FormMapping,
  leadRecordOf,
  salesPersonIdsOf,
} from "./lead-record.ts";
import type { SyncRun } from "./run.ts";

/** A lead as the Graph API's form leads edge returns it. */
export type GraphLead = {
  id: string;
  created_time: string;
  field_data?: Array<{ name: string; values?: Array<string> }>;
};

/** The lead's answers by field name (first value, or ""). */
function fieldDataOf(lead: GraphLead): Record<string, string> {
  const fieldData: Record<string, string> = {};
  for (const field of lead.field_data || []) {
    fieldData[field.name] = field.values?.[0] || "";
  }
  return fieldData;
}

/** Lists the lead in a preview; otherwise saves it unless it is a duplicate, then links sales people, tag and flow lead actions. */
export async function syncLead(
  run: SyncRun,
  tenantId: string,
  formId: string,
  formMapping: FormMapping,
  lead: GraphLead,
): Promise<void> {
  const leadgenId = lead.id;
  const fieldData = fieldDataOf(lead);
  if (run.preview) {
    run.previewLeads.push({
      leadgen_id: leadgenId,
      form_id: formId,
      created_time: lead.created_time,
      field_data: fieldData,
    });
    return;
  }

  const contact = formLeadFields(formMapping, fieldData);
  if (await isDuplicateLead(run.db, tenantId, leadgenId, contact)) {
    run.skipped++;
    return;
  }

  const salesPersonIds = salesPersonIdsOf(formMapping);
  const leadRecord = await leadRecordOf(run.db, {
    tenantId,
    formId,
    leadgenId,
    createdTime: lead.created_time,
    fieldData,
    formMapping,
    contact,
  });
  const { data: newLead, error: insertError } = await run.db
    .from("leads")
    .insert(leadRecord)
    .select("id")
    .single();
  if (insertError) {
    console.error("Error inserting lead:", insertError);
    run.errors.push(`Lead ${leadgenId}: ${insertError.message}`);
    return;
  }
  run.synced++;
  await linkSalesPeople(run, tenantId, newLead.id, salesPersonIds);
  await applyFormTag(run, tenantId, newLead.id, formMapping.tag_id);
  await runFormLeadActions(run, tenantId, formId, leadgenId, newLead.id);
}
