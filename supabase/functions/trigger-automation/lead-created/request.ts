// The lead_created run a flow's "create lead" step starts for the lead it made.

/** The run the step belongs to: its tenant, depth and loop chain. */
export type LeadCreatedContext = {
  tenantId: string;
  depth: number;
  chain: Array<string>;
};

/** The lead a "create lead" step inserted, as its executor returns it. */
export type CreatedLead = {
  lead_id?: unknown;
  duplicate?: unknown;
};

/** Run bookkeeping a step's data carries, which the new run must not get. */
const RUN_KEYS = new Set(["previous_step_output", "agent_output"]);

/** The step's own data, without the run's bookkeeping (`_node_outputs` is circular). */
function leadFields(
  stepData: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(stepData).filter(
      ([key]) => !key.startsWith("_") && !RUN_KEYS.has(key),
    ),
  );
}

/** The trigger-automation body that starts lead_created automations. */
export type LeadCreatedRequest = {
  trigger_type: "lead_created";
  tenant_id: string;
  data: Record<string, unknown>;
  _execution_depth: number;
  _execution_chain: Array<string>;
};

/**
 * The trigger-automation request that starts the tenant's lead_created
 * automations for a lead the step just inserted, one level deeper in the same
 * loop chain; null when the step found an existing lead or made none.
 */
export function leadCreatedRequest(
  created: CreatedLead | null | undefined,
  stepData: Record<string, unknown>,
  context: LeadCreatedContext,
): LeadCreatedRequest | null {
  const leadId = created?.lead_id;
  if (typeof leadId !== "string" || !leadId || created?.duplicate === true) {
    return null;
  }
  return {
    trigger_type: "lead_created",
    tenant_id: context.tenantId,
    data: { ...leadFields(stepData), id: leadId, lead_id: leadId },
    _execution_depth: context.depth + 1,
    _execution_chain: context.chain,
  };
}
