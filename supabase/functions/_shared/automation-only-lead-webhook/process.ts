/**
 * A lead alert that only runs the tenant's flow (no CRM lead): checks the
 * webhook secret, routes the lead to its client, skips duplicates, then
 * triggers the flow.
 */
import { firstLeadPayloadString } from "../lead-routing.ts";
import { digest, leadAlertContentKey } from "./alert-key.ts";
import { alreadyHandled } from "./duplicates.ts";
import { leadAlertContent } from "./lead-content.ts";
import { triggerLeadAlert } from "./trigger.ts";
import type { AutomationOnlyLeadResult } from "./types.ts";

export type { AutomationOnlyLeadResult } from "./types.ts";

const invalidSecret = (): AutomationOnlyLeadResult => ({
  status: 403,
  body: { error: "invalid_webhook_secret" },
});

export async function processAutomationOnlyLeadWebhook(
  supabase: any,
  supabaseUrl: string,
  serviceKey: string,
  options: {
    tenantId: string;
    automationId: string;
    triggerConfiguration: Record<string, unknown>;
    body: Record<string, unknown>;
    payload: Record<string, unknown>;
    source?: string;
    requireWebhookSecret?: boolean;
    suppliedSecret?: string | null;
  },
): Promise<AutomationOnlyLeadResult> {
  const {
    tenantId,
    automationId,
    triggerConfiguration,
    body,
    payload,
    source = "webhook",
    requireWebhookSecret = false,
    suppliedSecret = null,
  } = options;

  const expectedSecret = String(triggerConfiguration.webhook_secret ?? "");
  if (requireWebhookSecret) {
    if (!expectedSecret || !suppliedSecret) {
      return invalidSecret();
    }
    if ((await digest(expectedSecret)) !== (await digest(suppliedSecret))) {
      return invalidSecret();
    }
  }

  const lead = await leadAlertContent(
    supabase,
    tenantId,
    triggerConfiguration,
    body,
    payload,
  );
  const { routedClient, routing } = lead;
  const contentKey = leadAlertContentKey({
    clientPhone: lead.payloadClientPhone || routing.client_phone || "",
    leadName: lead.leadName,
    leadPhone: lead.leadPhone,
    leadEmail: lead.leadEmail,
  });
  const externalId = firstLeadPayloadString(payload, [
    "external_id",
    "leadgen_id",
    "lead_id",
    "id",
  ]);
  const dedupeExternalId =
    externalId || `fp:${(await digest(contentKey)).slice(0, 40)}`;

  const duplicate = await alreadyHandled(supabase, {
    tenantId,
    automationId,
    contentKey,
    receipt: {
      tenant_id: tenantId,
      source,
      external_id: dedupeExternalId,
      client_id: routedClient?.client_id ?? null,
      form_id:
        firstLeadPayloadString(payload, ["form_id", "facebook_form_id"]) ||
        null,
    },
  });
  if (duplicate) {
    return duplicate;
  }

  const normalized = {
    ...payload,
    contact_name: lead.leadName,
    company_name: firstLeadPayloadString(payload, [
      "lead_company",
      "company_name",
      "company",
    ]),
    phone: lead.leadPhone,
    email: lead.leadEmail,
    lead_name: lead.leadName,
    lead_phone: lead.leadPhone,
    lead_email: lead.leadEmail,
    source: firstLeadPayloadString(payload, ["source"]) || source,
    crm_lead_created: false,
    ...routing,
    raw_payload: body,
  };

  return triggerLeadAlert(supabaseUrl, serviceKey, {
    automationId,
    tenantId,
    source: requireWebhookSecret ? "flow_webhook" : "lead_intake_redirect",
    data: normalized,
    clientId: routedClient?.client_id ?? null,
  });
}
