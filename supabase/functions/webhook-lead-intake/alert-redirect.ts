import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { processAutomationOnlyLeadWebhook } from "../_shared/automation-only-lead-webhook/process.ts";
import { resolveLeadAlertAutomation } from "../_shared/automation-only-lead-webhook/resolve-automation.ts";
import { isClientLeadAlertPayload } from "../_shared/lead-routing.ts";
import type { LeadPayload } from "./lead-payload.ts";
import { json } from "./respond.ts";

/**
 * A client lead alert (or an explicit automation_id) does not create a CRM
 * lead: it runs the tenant's inbound_webhook_lead flow instead. Answers null
 * when the request is an ordinary CRM lead.
 */
export async function redirectLeadAlert(
  supabase: SupabaseClient,
  env: { supabaseUrl: string; supabaseKey: string },
  url: URL,
  // deno-lint-ignore no-explicit-any
  rawBody: any,
  payload: LeadPayload,
  tenantId: string | null,
): Promise<Response | null> {
  const { supabaseUrl, supabaseKey } = env;
  const alertPayload: Record<string, unknown> = {
    ...(typeof rawBody === "object" && rawBody
      ? (rawBody as Record<string, unknown>)
      : {}),
    ...(payload as Record<string, unknown>),
  };
  const queryAutomationId =
    url.searchParams.get("automation_id")?.trim() || undefined;
  const explicitAutomationId =
    queryAutomationId ||
    (typeof payload.automation_id === "string"
      ? payload.automation_id.trim()
      : undefined);

  if (explicitAutomationId || isClientLeadAlertPayload(alertPayload)) {
    const resolvedAutomation = await resolveLeadAlertAutomation(
      supabase,
      tenantId!,
      explicitAutomationId || null,
      payload.client_id,
    );

    if (!resolvedAutomation) {
      return json(
        {
          success: false,
          error: "lead_alert_automation_not_found",
          hint: "Configure an active flow with trigger inbound_webhook_lead, or POST to automation-lead-webhook?automation_id=… with x-webhook-secret.",
          crm_lead_created: false,
        },
        404,
      );
    }

    const result = await processAutomationOnlyLeadWebhook(
      supabase,
      supabaseUrl,
      supabaseKey,
      {
        tenantId: tenantId!,
        automationId: resolvedAutomation.automationId,
        triggerConfiguration: resolvedAutomation.configuration,
        body:
          typeof rawBody === "object" && rawBody
            ? (rawBody as Record<string, unknown>)
            : {},
        payload: alertPayload,
        source: "webhook_intake_redirect",
      },
    );

    return json(result.body, result.status);
  }
  return null;
}
