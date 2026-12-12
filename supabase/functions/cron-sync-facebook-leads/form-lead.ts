// One Facebook lead of an integration-mapped form: skip it when known, else
// send a notification-only trigger or import it into the CRM.
import {
  buildLeadRoutingPayload,
  resolveLeadClient,
} from "../_shared/lead-routing.ts";
import { importCrmLead } from "./crm-lead.ts";
import { isKnownLead } from "./known-lead.ts";
import { buildLeadRecord } from "./lead-record.ts";
import { notifyWithoutLead } from "./notify-only.ts";
import {
  type FormMapping,
  parseFieldData,
  type SyncContext,
} from "./sync-context.ts";

export async function processFormLead(
  ctx: SyncContext,
  integration: any,
  formId: string,
  mapping: FormMapping,
  fbLead: any,
  firstPage: boolean,
): Promise<void> {
  const { supabase, totals } = ctx;
  const leadgenId = fbLead.id;

  if (await isKnownLead(supabase, integration.tenant_id, leadgenId)) {
    totals.skipped++;
    return;
  }

  const fieldData = parseFieldData(fbLead);
  const routedClient = await resolveLeadClient(
    supabase,
    integration.tenant_id,
    mapping.client_id,
  );
  const routingPayload = buildLeadRoutingPayload(routedClient, fieldData);
  const leadRecord = buildLeadRecord({
    tenantId: integration.tenant_id,
    formId,
    leadgenId,
    mapping,
    fbLead,
    fieldData,
    clientId: routedClient?.client_id || null,
    formQaSummary: routingPayload.form_qa_summary,
    firstPage,
  });

  if (mapping.create_crm_lead === false) {
    await notifyWithoutLead(ctx, {
      tenantId: integration.tenant_id,
      formId,
      leadgenId,
      clientId: routedClient?.client_id || null,
      leadRecord,
      routingPayload,
    });
    return;
  }

  await importCrmLead(ctx, {
    tenantId: integration.tenant_id,
    formId,
    leadgenId,
    mapping,
    leadRecord,
    routingPayload,
    fieldData,
    firstPage,
  });
}
