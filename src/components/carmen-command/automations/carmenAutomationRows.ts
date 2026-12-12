// Trigger/step action type of a Carmen WhatsApp session (flow builder).
export const CARMEN_SESSION_TYPE = "carmen_whatsapp_session";

export type CarmenAutomationRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  keywords: Array<string>;
  /** Labels of the WhatsApp connections the Carmen trigger is pinned to. */
  connections: Array<string>;
  /** True when a flow trigger step of type carmen_whatsapp_session exists. */
  hasCarmenTrigger: boolean;
};

type StepConfig = Record<string, any>;

export type CarmenStep = { step_type: string; configuration: StepConfig };

export type AutomationRead = {
  id: string;
  name: string;
  description: string | null;
  active: boolean | null;
  trigger_type: string;
  configuration: unknown;
};

/** A step or automation configuration as an object (legacy rows hold JSON text). */
export function asConfig(value: unknown): StepConfig {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as StepConfig;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as StepConfig;
      }
    } catch {
      // ignore malformed legacy configuration
    }
  }
  return {};
}

/** Group the Carmen session steps by their automation. */
export function groupSteps(
  steps: Array<{
    automation_id: string;
    step_type: string;
    configuration: unknown;
  }>,
) {
  const byAutomation = new Map<string, Array<CarmenStep>>();
  for (const s of steps) {
    const list = byAutomation.get(s.automation_id) || [];
    list.push({
      step_type: s.step_type,
      configuration: asConfig(s.configuration),
    });
    byAutomation.set(s.automation_id, list);
  }
  return byAutomation;
}

/**
 * Carmen automations: the flow trigger type (current), the legacy
 * whatsapp_message_received + carmen_session_mode header (as created by
 * Automations.tsx), or any flow step of the Carmen session type.
 */
export function pickCarmenAutomations(
  autos: Array<AutomationRead>,
  stepsByAutomation: Map<string, Array<CarmenStep>>,
) {
  return autos.filter(
    (a) =>
      a.trigger_type === CARMEN_SESSION_TYPE ||
      asConfig(a.configuration).carmen_session_mode === true ||
      stepsByAutomation.has(a.id),
  );
}

/** The WhatsApp connection ids the steps pin Carmen to. */
export function integrationIdsOf(steps: Array<CarmenStep>) {
  return steps
    .map((s) => s.configuration.carmen_integration_id)
    .filter((id): id is string => typeof id === "string" && !!id);
}

/** One list row: keywords and connections from the trigger steps when there are any. */
export function toCarmenAutomationRow(
  a: AutomationRead,
  carmenSteps: Array<CarmenStep>,
  labels: Map<string, string>,
): CarmenAutomationRow {
  // Trigger steps are what the WhatsApp webhook actually matches on.
  const triggerSteps = carmenSteps.filter((s) => s.step_type === "trigger");
  const sourceSteps = triggerSteps.length ? triggerSteps : carmenSteps;
  const stepKeywords = sourceSteps.flatMap((s) =>
    keywordsFromConfig(s.configuration),
  );
  const keywords = [
    ...new Set(
      stepKeywords.length
        ? stepKeywords
        : keywordsFromConfig(asConfig(a.configuration)),
    ),
  ];
  const connections = [
    ...new Set(
      integrationIdsOf(sourceSteps).map(
        (id) => labels.get(id) || `חיבור לא זמין (${id.slice(0, 8)})`,
      ),
    ),
  ];
  return {
    id: a.id,
    name: a.name,
    description: a.description,
    active: a.active ?? true,
    keywords,
    connections,
    hasCarmenTrigger: triggerSteps.length > 0,
  };
}

/** The trigger keywords of one configuration (list form first, then the single one). */
function keywordsFromConfig(cfg: StepConfig): Array<string> {
  if (Array.isArray(cfg.trigger_keywords) && cfg.trigger_keywords.length > 0) {
    return cfg.trigger_keywords
      .map((k: unknown) => String(k ?? "").trim())
      .filter(Boolean);
  }
  return cfg.trigger_keyword ? [String(cfg.trigger_keyword).trim()] : [];
}
