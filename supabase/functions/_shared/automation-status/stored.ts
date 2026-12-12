// Writing a screen's status selection into a trigger's conditions or a status
// action's configuration, and reading the action's back as a selection.
import {
  decodeStatusSelection,
  encodeStatusSelection,
  isAutomationStatusKind,
} from "./selection.ts";

/** Writes the selected statuses into the conditions (list and first-status forms). */
export function applyTriggerStatusFilters(
  conditions: Record<string, unknown>,
  encodedValues: Array<string> | null | undefined,
): void {
  const parsed = (encodedValues || [])
    .map((encoded) => decodeStatusSelection(encoded))
    .filter((item) => item.value && item.value !== "any");
  if (parsed.length === 0) {
    delete conditions.new_status;
    delete conditions.status_kind;
    delete conditions.new_statuses;
    return;
  }
  conditions.new_statuses = parsed.map((item) => ({
    value: item.value,
    kind: item.kind,
  }));
  conditions.new_status = parsed[0].value;
  if (parsed[0].kind) {
    conditions.status_kind = parsed[0].kind;
  } else {
    delete conditions.status_kind;
  }
}

/** Writes one selected status into the conditions; "any" clears it. */
export function applyTriggerStatusCondition(
  conditions: Record<string, unknown>,
  encoded: string | null | undefined,
): void {
  if (!encoded || encoded === "any") {
    delete conditions.new_status;
    delete conditions.status_kind;
    return;
  }
  const { kind, value } = decodeStatusSelection(encoded);
  if (!value) {
    return;
  }
  conditions.new_status = value;
  if (kind) {
    conditions.status_kind = kind;
  } else {
    delete conditions.status_kind;
  }
}

/** Writes the selected status (and a lead status field) into an action's configuration. */
export function applyStatusActionFields(
  configuration: Record<string, unknown>,
  encoded: string | null | undefined,
): void {
  const { kind, value } = decodeStatusSelection(encoded);
  configuration.status = value;
  if (kind === "response_status" || kind === "pipeline_stage") {
    configuration.status_field = kind;
  } else {
    delete configuration.status_field;
  }
}

/** A trigger's saved status as a selection string; "any" when none. */
export function encodeStoredTriggerStatus(
  conditions:
    | {
        new_status?: string | null;
        status_kind?: string | null;
      }
    | null
    | undefined,
): string {
  if (!conditions?.new_status || conditions.new_status === "any") {
    return "any";
  }
  if (isAutomationStatusKind(conditions.status_kind)) {
    return encodeStatusSelection(conditions.status_kind, conditions.new_status);
  }
  return conditions.new_status;
}

/** An action's saved status as a selection string. */
export function encodeStoredActionStatus(
  configuration:
    | {
        status?: string | null;
        status_field?: string | null;
        entity?: string | null;
      }
    | null
    | undefined,
): string {
  const status = configuration?.status || "";
  if (!status) {
    return "";
  }
  if (
    configuration?.status_field === "response_status" ||
    configuration?.status_field === "pipeline_stage"
  ) {
    return encodeStatusSelection(configuration.status_field, status);
  }
  if (configuration?.entity === "task") {
    return encodeStatusSelection("task_status", status);
  }
  if (configuration?.entity === "client") {
    return encodeStatusSelection("client_status", status);
  }
  return status;
}
