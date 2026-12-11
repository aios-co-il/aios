import {
  hasValidCarmenIntegrationPin,
  mergeCarmenStepConfig,
  readCarmenConfig,
  type CarmenAutomationConfig,
} from "../../carmen-config.ts";
import type { DbClient } from "../../supabase-clients.ts";
import {
  rankCarmenTriggerSteps,
  type CarmenAutomationTurn,
  type CarmenTriggerStep,
} from "./automation-ranking.ts";

export type CarmenSessionAutomation = {
  id: string;
  name: string;
  configuration: CarmenAutomationConfig;
};

// Find the Carmen session automation for a tenant.
// Only flow-based triggers (step_type='trigger', action_type='carmen_whatsapp_session') are
// considered. The legacy `whatsapp_message_received` + `carmen_session_mode=true` form is
// intentionally ignored — every Carmen automation must live in the flow builder so that the
// inbound integration scope and the outbound action step are explicitly defined.
//
// When `integrationId` is provided, we prefer a step whose `carmen_integration_id` matches it.
// Steps pinned to a different integration are excluded. Unpinned steps are used as a fallback
// when no pinned match exists.
/** Select an active automation whose integration pin and scope fit this turn. */
export async function findCarmenSessionAutomation(
  supabase: DbClient,
  tenantId: string,
  integrationId?: string | null,
  ctx?: CarmenAutomationTurn,
): Promise<CarmenSessionAutomation | null> {
  const flowSteps = await loadCarmenTriggerSteps(supabase, tenantId);
  if (!flowSteps) {
    return null;
  }

  const ranked = rankCarmenTriggerSteps(flowSteps, integrationId, ctx);
  if (ranked.length === 0) {
    return null;
  }

  return await firstActiveAutomation(supabase, ranked);
}

/** The tenant's Carmen trigger steps with a valid integration pin; null when it has none. */
async function loadCarmenTriggerSteps(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<CarmenTriggerStep> | null> {
  const { data: flowStepRows } = await supabase
    .from("automation_flow_steps")
    .select("automation_id, configuration")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session");

  if (!flowStepRows || flowStepRows.length === 0) {
    return null;
  }
  return flowStepRows.flatMap((s) => {
    if (!hasValidCarmenIntegrationPin(s.configuration)) {
      console.warn("[carmen] invalid automation integration pin", {
        tenantId,
        automationId: s.automation_id,
      });
      return [];
    }
    return [
      {
        automation_id: s.automation_id,
        configuration: readCarmenConfig(s.configuration),
      },
    ];
  });
}

/** The best-ranked step whose automation is active, with the step's config merged in. */
async function firstActiveAutomation(
  supabase: DbClient,
  ranked: Array<CarmenTriggerStep>,
): Promise<CarmenSessionAutomation | null> {
  const automationIds = ranked.map((s) => s.automation_id);
  const { data: automations } = await supabase
    .from("automations")
    .select("id, name, configuration")
    .in("id", automationIds)
    .eq("active", true);
  if (!automations || automations.length === 0) {
    return null;
  }

  const activeById = new Map(automations.map((a) => [a.id, a] as const));
  for (const s of ranked) {
    const auto = activeById.get(s.automation_id);
    if (!auto) {
      continue;
    }
    return {
      ...auto,
      configuration: mergeCarmenStepConfig(auto.configuration, s.configuration),
    };
  }
  return null;
}
