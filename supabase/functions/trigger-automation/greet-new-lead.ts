import { sendFirstMessage } from "../_shared/lead-agent/first-message.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/**
 * On a lead_created event, lets the org's sales agent write to the lead first (`_shared/lead-agent`).
 * Only an event our own functions sent counts (`isServiceCaller`): any member of the org can post one
 * that names an existing lead. A run of one automation by id is a test or a rerun, not a new lead. A
 * failure is logged and never stops the org's automations.
 */
export async function greetNewLead(
  db: DbClient,
  requestBody: {
    automationId?: string;
    trigger_type?: string;
    data?: { lead_id?: unknown; id?: unknown };
  },
  tenantId: string,
  isServiceCaller: boolean,
  send: typeof sendFirstMessage = sendFirstMessage,
): Promise<void> {
  const { automationId, trigger_type: event, data } = requestBody;
  const leadId = asUuidOrNull(data?.lead_id ?? data?.id);
  if (!isServiceCaller || automationId || event !== "lead_created" || !leadId) {
    return;
  }
  try {
    await send(db, { tenantId, leadId });
  } catch (error) {
    console.error("[lead-agent] first message failed", { leadId, error });
  }
}
