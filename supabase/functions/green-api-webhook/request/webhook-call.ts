// One verified webhook call: the line it belongs to and what kind of event it
// carries. Field names match the handler steps that read them.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { WebhookLine } from "../../_shared/green-api-webhook-auth/line.ts";
import type { GreenWebhook } from "../green-api/payload.ts";

export type WebhookCall = {
  supabaseClient: DbClient;
  webhookData: GreenWebhook;
  instanceId: string | number;
  integration: WebhookLine;
  tenantId: string;
  connectionUserId: string | null;
  apiToken: string | null;
  connectionDisplayName: string | null;
  typeWebhook: string | undefined;
  /** Our own WhatsApp id on this line. */
  selfWid: string | null;
  senderWid: string | null;
  isIncoming: boolean;
  /** Sent from the phone or by the API. */
  isOutgoing: boolean;
  /** Sent from the WhatsApp app directly, not via the API or automations. */
  isManualOutgoing: boolean;
};
