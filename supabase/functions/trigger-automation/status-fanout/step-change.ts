// What a "change status" step changed: the date column it also sets, whether
// it fires status triggers, and the lead status change it made.

/** The part of a "change status" step's settings the fan-out reads. */
export type StatusStepConfig = {
  entity?: unknown;
  status?: unknown;
  status_field?: unknown;
  fire_status_triggers?: unknown;
  update_field?: unknown;
  update_field_value?: unknown;
};

/**
 * The date column a "change status" step also sets ("today" in a chosen field),
 * as column and value, or nothing when the step sets none.
 */
export function stepDateColumns(
  config: StatusStepConfig,
  now: Date = new Date(),
): Record<string, string> {
  const field = config.update_field;
  if (typeof field !== "string" || !field || field === "none") {
    return {};
  }
  return config.update_field_value === "today"
    ? { [field]: now.toISOString().split("T")[0] }
    : {};
}

/** A lead's two status columns. */
export type LeadStatuses = {
  status: string | null;
  response_status: string | null;
};

/** The lead status change a step made, as the trigger payload names it. */
export type LeadStatusChange = {
  leadId: string;
  kind: "response_status" | "pipeline_stage";
  oldStatus: string | null;
  newStatus: string;
};

/** True when the step is set to start status-change automations for a lead. */
export function firesStatusTriggers(config: StatusStepConfig): boolean {
  const onLead = !config.entity || config.entity === "lead";
  return config.fire_status_triggers === true && onLead;
}

/**
 * The change a step made to a lead, or null when it changed nothing: no status
 * configured, or the lead already had it.
 */
export function leadStatusChange(
  config: StatusStepConfig,
  leadId: string,
  before: LeadStatuses,
): LeadStatusChange | null {
  const newStatus = config.status;
  if (typeof newStatus !== "string" || !newStatus) {
    return null;
  }
  const kind =
    config.status_field === "response_status"
      ? "response_status"
      : "pipeline_stage";
  const oldStatus =
    kind === "response_status" ? before.response_status : before.status;
  return oldStatus === newStatus
    ? null
    : { leadId, kind, oldStatus, newStatus };
}
