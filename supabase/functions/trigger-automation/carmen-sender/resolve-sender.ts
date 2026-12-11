import {
  isPrimaryCarmenIntegration,
  resolveCarmenStepSendIntegration,
} from "./step-integration.ts";

export async function resolveCarmenSenderForTenant(
  supabase: any,
  tenantId: string,
): Promise<{
  carmenStep: any | null;
  integration: any | null;
  reason?: string;
}> {
  const { data: triggerSteps, error: triggerStepsError } = await supabase
    .from("automation_flow_steps")
    .select("automation_id, configuration, created_at")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session")
    .order("created_at", { ascending: true });
  if (triggerStepsError) {
    throw triggerStepsError;
  }

  const automationIds = [
    ...new Set((triggerSteps || []).map((step: any) => step.automation_id)),
  ];
  if (!automationIds.length) {
    return { carmenStep: null, integration: null, reason: "no Carmen flow" };
  }

  const { data: activeAutomations, error: automationsError } = await supabase
    .from("automations")
    .select("id, name")
    .in("id", automationIds)
    .eq("active", true);
  if (automationsError) {
    throw automationsError;
  }

  const activeIds = new Set(
    (activeAutomations || []).map((automation: any) => automation.id),
  );
  const rankedSteps = (triggerSteps || [])
    .filter((step: any) => activeIds.has(step.automation_id))
    .sort((a: any, b: any) => {
      const aAll =
        (a.configuration?.carmen_scope_mode || "all") === "all" ? 0 : 1;
      const bAll =
        (b.configuration?.carmen_scope_mode || "all") === "all" ? 0 : 1;
      return aAll - bAll;
    });
  if (!rankedSteps.length) {
    return {
      carmenStep: null,
      integration: null,
      reason: "tenant Carmen flow is inactive",
    };
  }

  // System notifications only ever go out from a PRIMARY Carmen connection.
  // A Carmen flow pinned to a secondary connection (e.g. the owner's personal
  // phone) is skipped, never used as the sender.
  let fallbackReason = "Carmen integration missing";
  for (const carmenStep of rankedSteps) {
    const integration = await resolveCarmenStepSendIntegration(
      supabase,
      tenantId,
      carmenStep,
    );
    if (!integration?.user_id) {
      continue;
    }
    if (!(await isPrimaryCarmenIntegration(supabase, tenantId, integration))) {
      fallbackReason = "only secondary Carmen connections";
      continue;
    }
    return { carmenStep, integration };
  }
  return {
    carmenStep: rankedSteps[0],
    integration: null,
    reason: fallbackReason,
  };
}
