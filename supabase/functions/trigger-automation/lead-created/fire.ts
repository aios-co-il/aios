import {
  leadCreatedRequest,
  type CreatedLead,
  type LeadCreatedContext,
} from "./request.ts";

/** What starting the lead_created automations came to. */
export type LeadCreatedFired = {
  ok: boolean;
  executed?: unknown;
  error?: string;
};

/**
 * Starts the tenant's lead_created automations for the lead a flow step just
 * created, as webhook-lead-intake does for its leads. Returns what
 * trigger-automation answered, or null when there is nothing to start. Never
 * throws: the lead already exists, so a failed start must not fail the step.
 */
export async function fireLeadCreated(
  created: CreatedLead | null | undefined,
  stepData: Record<string, unknown>,
  context: LeadCreatedContext,
  send: typeof fetch = fetch,
): Promise<LeadCreatedFired | null> {
  const request = leadCreatedRequest(created, stepData, context);
  if (!request) {
    return null;
  }
  try {
    return await postLeadCreated(send, request);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function postLeadCreated(
  send: typeof fetch,
  request: unknown,
): Promise<LeadCreatedFired> {
  const response = await send(
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/trigger-automation`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify(request),
    },
  );
  const reply: { error?: string; executed?: unknown } = await response
    .json()
    .catch(() => ({}));
  return response.ok
    ? { ok: true, executed: reply.executed }
    : {
        ok: false,
        error: reply.error || `trigger-automation returned ${response.status}`,
      };
}
