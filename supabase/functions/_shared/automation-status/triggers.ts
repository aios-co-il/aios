// Which record a status-change trigger is about, and which status kind it implies.
import type { AutomationStatusKind, StatusStageScope } from "./selection.ts";

/** The record a status-change trigger fires for, or null for any other trigger. */
export function triggerScope(
  triggerType: string | null | undefined,
): StatusStageScope | null {
  if (triggerType === "lead_status_changed") {
    return "lead";
  }
  if (triggerType === "task_status_changed") {
    return "task";
  }
  if (triggerType === "client_status_changed") {
    return "client";
  }
  if (triggerType === "onboarding_status_changed") {
    return "onboarding";
  }
  return null;
}

/** The distinct scopes of these triggers, in order. */
export function scopesForTriggers(
  triggerTypes: Array<string | null | undefined>,
): Array<StatusStageScope> {
  const scopes: Array<StatusStageScope> = [];
  for (const triggerType of triggerTypes) {
    const scope = triggerScope(triggerType);
    if (scope && !scopes.includes(scope)) {
      scopes.push(scope);
    }
  }
  return scopes;
}

/** The status kind a task, client or onboarding trigger implies; leads have two, so none. */
export function impliedStatusKind(
  triggerType: string | null | undefined,
): AutomationStatusKind | null {
  if (triggerType === "task_status_changed") {
    return "task_status";
  }
  if (triggerType === "client_status_changed") {
    return "client_status";
  }
  if (triggerType === "onboarding_status_changed") {
    return "onboarding_status";
  }
  return null;
}

/** The automation's trigger types: the configured list, else its single trigger_type. */
export function readTriggerTypes(automation: {
  trigger_type?: string | null;
  configuration?: { trigger_types?: unknown } | null;
}): Array<string> {
  const configured = automation.configuration?.trigger_types;
  if (Array.isArray(configured)) {
    const types = configured
      .map((value) => String(value || ""))
      .filter(Boolean);
    if (types.length > 0) {
      return types;
    }
  }
  return automation.trigger_type ? [automation.trigger_type] : [];
}
