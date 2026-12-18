// Opens a webhook call: checks the database is answering, finds the line the
// call names and refuses a call without that line's token.
import {
  serviceClient,
  type DbClient,
} from "../../_shared/supabase-clients.ts";
import { findWebhookLine } from "../../_shared/green-api-webhook-auth/line.ts";
import type { GreenWebhook } from "../green-api/payload.ts";
import { jsonResponse } from "../respond.ts";
import {
  refuseUnverifiedCall,
  unauthorizedWebhookResponse,
} from "../webhook-auth.ts";
import { readWebhookBody } from "./read-body.ts";
import type { WebhookCall } from "./webhook-call.ts";

/** The verified call, or the Response that ends it. */
export async function openCall(req: Request): Promise<WebhookCall | Response> {
  const supabaseClient = serviceClient();

  if (!(await databaseAnswers(supabaseClient))) {
    console.warn(
      "⚠️ DB health check failed, returning early to reduce pressure",
    );
    return jsonResponse({ received: true, deferred: true });
  }

  const webhookData = await readWebhookBody(req);

  // Extract instance ID from webhook to identify the tenant
  const instanceId = webhookData.instanceData?.idInstance;
  if (!instanceId) {
    console.error("❌ No instance ID in webhook data");
    return jsonResponse({ error: "Missing instance ID" }, 400);
  }

  const { line: integration, error: integrationError } = await findWebhookLine(
    supabaseClient,
    instanceId,
  );

  if (integrationError) {
    console.error("❌ Error fetching integration:", integrationError);
    return jsonResponse({ error: "Integration lookup failed" }, 500);
  }

  // An unknown instance gets the same refusal as a wrong token, so a caller
  // cannot tell which instance ids exist.
  if (!integration) {
    console.error("❌ No active integration found for instance:", instanceId);
    return unauthorizedWebhookResponse();
  }

  const unverified = await refuseUnverifiedCall(req, integration);
  if (unverified) {
    return unverified;
  }

  return describeCall(supabaseClient, webhookData, instanceId, integration);
}

/**
 * False when a trivial read takes over 5 s: the call returns early instead of
 * piling up on a database under pressure. A read that errors still answers.
 */
async function databaseAnswers(supabaseClient: DbClient): Promise<boolean> {
  const healthCheck = await Promise.race([
    supabaseClient.from("tenants").select("id").limit(1),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("DB timeout")), 5000),
    ),
  ]).catch(() => null);

  return Boolean(healthCheck);
}

/** The call's line owner and event kind. */
async function describeCall(
  supabaseClient: DbClient,
  webhookData: GreenWebhook,
  instanceId: string | number,
  integration: WebhookCall["integration"],
): Promise<WebhookCall> {
  const connectionUserId = integration.user_id;
  let connectionDisplayName: string | null = null;
  if (connectionUserId) {
    const { data: connectionProfile } = await supabaseClient
      .from("profiles")
      .select("full_name")
      .eq("id", connectionUserId)
      .maybeSingle();
    connectionDisplayName = connectionProfile?.full_name || null;
  }

  const typeWebhook = webhookData.typeWebhook;

  return {
    supabaseClient,
    webhookData,
    instanceId,
    integration,
    tenantId: integration.tenant_id,
    connectionUserId,
    apiToken: integration.api_key,
    connectionDisplayName,
    typeWebhook,
    selfWid: webhookData?.instanceData?.wid || null,
    senderWid: webhookData?.senderData?.sender || null,
    isIncoming: typeWebhook === "incomingMessageReceived",
    isOutgoing:
      typeWebhook === "outgoingMessageReceived" ||
      typeWebhook === "outgoingAPIMessageReceived",
    isManualOutgoing: typeWebhook === "outgoingMessageReceived",
  };
}
