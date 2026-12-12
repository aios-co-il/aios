/** The client routing and lead contact fields a lead alert carries. */
import {
  buildLeadRoutingPayload,
  firstLeadPayloadString,
  resolveLeadClient,
} from "../lead-routing.ts";
import { fieldDataFromLeadWebhookBody } from "./fields.ts";

/**
 * Routes the lead to the trigger's (or payload's) client of the tenant, with
 * the payload's client phone, and its client name and email when no client
 * matched; and reads the lead's name, phone and email from the payload.
 */
export async function leadAlertContent(
  supabase: any,
  tenantId: string,
  triggerConfiguration: Record<string, unknown>,
  body: Record<string, unknown>,
  payload: Record<string, unknown>,
) {
  const formData = fieldDataFromLeadWebhookBody(body, payload);
  const routedClient = await resolveLeadClient(
    supabase,
    tenantId,
    triggerConfiguration.client_id || payload.client_id,
  );
  const routing = buildLeadRoutingPayload(routedClient, formData);
  const payloadClientPhone = firstLeadPayloadString(payload, [
    "client_phone",
    "recipient_phone",
  ]);
  if (payloadClientPhone) {
    routing.client_phone = payloadClientPhone;
  }
  if (!routedClient) {
    routing.client_name = firstLeadPayloadString(payload, [
      "client_name",
      "recipient_name",
    ]);
    routing.client_email = firstLeadPayloadString(payload, [
      "client_email",
      "recipient_email",
    ]);
  }

  return {
    routedClient,
    routing,
    payloadClientPhone,
    leadName: firstLeadPayloadString(payload, [
      "lead_name",
      "contact_name",
      "full_name",
      "name",
    ]),
    leadPhone: firstLeadPayloadString(payload, [
      "lead_phone",
      "phone",
      "phone_number",
      "mobile",
    ]),
    leadEmail: firstLeadPayloadString(payload, [
      "lead_email",
      "email",
      "email_address",
    ]),
  };
}
