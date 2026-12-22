// Fires lead_status_changed through trigger-automation for one change.
import { leadStatusChangedRequest, type FanoutContext } from "./request.ts";
import {
  fanoutResult,
  type AutomationResult,
  type FanoutResult,
} from "./result.ts";
import type { LeadStatusChange } from "./step-change.ts";

/**
 * Fires lead_status_changed with the service key and waits for the automations
 * it starts. Throws when the call fails or one of them fails, so the step that
 * changed the status shows the failure.
 */
export async function fireLeadStatusChanged(
  change: LeadStatusChange,
  context: FanoutContext,
): Promise<FanoutResult> {
  const response = await fetch(
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/trigger-automation`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify(leadStatusChangedRequest(change, context)),
    },
  );
  const reply: { error?: string; results?: Array<AutomationResult> } =
    await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `status-change automations: ${reply.error || `trigger-automation returned ${response.status}`}`,
    );
  }
  return fanoutResult(reply.results);
}
