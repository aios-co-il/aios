type StepConfiguration = Record<string, unknown>;

type AutomationRow = { id: string; configuration: unknown };

/**
 * Automations that name the client, in their own configuration or one of
 * their flow steps, and the integrations those automations use.
 */
export function findClientAutomationLinks(
  automations: Array<AutomationRow>,
  flowSteps: Array<{ automation_id: string; configuration: unknown }>,
  clientId: string,
) {
  const flowStepsByAutomation = groupFlowSteps(flowSteps);
  const automationIds = new Set<string>();
  const integrationIds = new Set<string>();

  for (const aut of automations) {
    const steps = flowStepsByAutomation.get(aut.id) || [];
    const related =
      automationReferencesClient(aut.configuration, clientId) ||
      steps.some((step) => step.client_id === clientId);
    if (related) {
      automationIds.add(aut.id);
    }
  }

  for (const aut of automations) {
    if (!automationIds.has(aut.id)) {
      continue;
    }
    const cfg = (aut.configuration || {}) as StepConfiguration;
    if (typeof cfg.integration_id === "string") {
      integrationIds.add(cfg.integration_id);
    }
    for (const step of flowStepsByAutomation.get(aut.id) || []) {
      if (typeof step.integration_id === "string") {
        integrationIds.add(step.integration_id);
      }
    }
  }

  return { automationIds, integrationIds };
}

/** Each automation's flow-step configurations. */
function groupFlowSteps(
  flowSteps: Array<{ automation_id: string; configuration: unknown }>,
) {
  const byAutomation = new Map<string, Array<StepConfiguration>>();
  for (const step of flowSteps) {
    const list = byAutomation.get(step.automation_id) || [];
    list.push((step.configuration || {}) as StepConfiguration);
    byAutomation.set(step.automation_id, list);
  }
  return byAutomation;
}

/** Whether a legacy automation's configuration or steps name the client. */

function automationReferencesClient(
  configuration: unknown,
  clientId: string,
): boolean {
  if (!configuration || typeof configuration !== "object") {
    return false;
  }
  const cfg = configuration as Record<string, unknown>;
  if (cfg.client_id === clientId) {
    return true;
  }
  const steps = cfg.steps ?? cfg.nodes;
  if (!Array.isArray(steps)) {
    return false;
  }
  return steps.some((step) => {
    if (!step || typeof step !== "object") {
      return false;
    }
    const conf = (step as { configuration?: Record<string, unknown> })
      .configuration;
    return conf?.client_id === clientId;
  });
}
