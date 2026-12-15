/**
 * The tenant's Carmen WhatsApp trigger step to send from: among active
 * automations, one whose scope is all chats comes first. `none` means the
 * tenant has no Carmen flow at all; `inactive` that none of them is active.
 */
export async function findTenantCarmenStep(
  supabase: any,
  tenantId: string,
): Promise<"none" | "inactive" | any> {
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
    return "none";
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
  return rankedSteps[0] ?? "inactive";
}
