import { sendCarmenReplyViaActionStep } from "../../_shared/carmen.ts";
import { formatClientFollowUpMessage } from "../../_shared/client-follow-up-message.ts";
import {
  isPrimaryCarmenIntegration,
  resolveCarmenStepSendIntegration,
} from "../carmen-sender/step-integration.ts";
import { findTenantCarmenStep } from "../carmen-sender/tenant-carmen-step.ts";
import { CLIENT_FOLLOW_UP_NOTIFICATION_TYPES } from "../notification-types.ts";

/**
 * Sends a client follow-up reminder from the client tenant's primary Carmen
 * line. `handled: false` hands the request to the generic automations.
 */
export async function sendClientFollowUpFromTenantCarmen(
  supabase: any,
  requestBody: any,
) {
  const clientId = String(requestBody?.data?.client_id || "").trim();
  if (!clientId) {
    return { handled: false };
  }
  const notificationType = String(requestBody?.trigger_type || "");
  if (!CLIENT_FOLLOW_UP_NOTIFICATION_TYPES.has(notificationType)) {
    return { handled: false };
  }
  const client = await readFollowUpClient(supabase, clientId);
  if (!client) {
    return { handled: true, sent: false, reason: "client not found" };
  }
  if (!client.tenant_id) {
    return { handled: true, sent: false, reason: "client tenant is missing" };
  }
  const tenantId = client.tenant_id;
  const recipientPhone = String(
    requestBody?.data?.recipient_phone || "",
  ).trim();
  if (!recipientPhone) {
    return refused("recipient phone is missing", tenantId);
  }

  const carmenStep = await findTenantCarmenStep(supabase, tenantId);
  if (carmenStep === "none") {
    return { handled: false };
  }
  if (carmenStep === "inactive") {
    return refused("tenant Carmen flow is inactive", tenantId);
  }
  const integration = await resolveCarmenStepSendIntegration(
    supabase,
    tenantId,
    carmenStep,
  );
  if (!integration?.user_id) {
    return { handled: false };
  }
  if (!(await isPrimaryCarmenIntegration(supabase, tenantId, integration))) {
    return refused("only secondary Carmen connections", tenantId);
  }

  const sent = await sendCarmenReplyViaActionStep({
    supabase,
    automationId: carmenStep.automation_id,
    tenantId,
    connectionUserId: integration.user_id,
    chatId: `${String(recipientPhone).replace(/\D/g, "")}@c.us`,
    phoneNumber: recipientPhone,
    isGroup: false,
    message: followUpMessage(requestBody, notificationType, client),
    sendKind: "staff_alert",
  });
  console.log("[client-follow-up-carmen]", {
    notification_type: notificationType,
    client_id: client.id,
    tenant_id: tenantId,
    recipient_phone: recipientPhone,
    sent,
  });
  return {
    handled: true,
    sent,
    client_id: client.id,
    notification_type: notificationType,
    tenant_id: tenantId,
  };
}

/** The client the reminder is about; a read error throws. */
async function readFollowUpClient(supabase: any, clientId: string) {
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name, tenant_id, agency_id, follow_up_date, status")
    .eq("id", clientId)
    .maybeSingle();
  if (clientError) {
    throw clientError;
  }
  return client;
}

/** A handled request that sent nothing, and why. */
function refused(reason: string, tenantId: string) {
  return { handled: true, sent: false, reason, tenant_id: tenantId };
}

/** The reminder text for the recipient and the client's assignees. */
function followUpMessage(
  requestBody: any,
  notificationType: string,
  client: any,
): string {
  const recipientName = String(requestBody?.data?.recipient_name || "").trim();
  const assigneeNames = Array.isArray(requestBody?.data?.assignee_names)
    ? requestBody.data.assignee_names
        .map((name: unknown) => String(name || "").trim())
        .filter(Boolean)
    : [];
  return formatClientFollowUpMessage(
    notificationType,
    client,
    recipientName,
    assigneeNames,
  );
}
