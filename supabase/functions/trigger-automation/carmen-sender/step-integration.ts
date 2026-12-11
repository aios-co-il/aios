import { resolveCarmenConnectionRole } from "../../_shared/carmen-connection-role.ts";

export async function resolveCarmenStepSendIntegration(
  supabase: any,
  tenantId: string,
  carmenStep: any,
): Promise<any | null> {
  const { data: actionStep, error: actionStepError } = await supabase
    .from("automation_flow_steps")
    .select("configuration")
    .eq("automation_id", carmenStep.automation_id)
    .eq("step_type", "action")
    .in("action_type", [
      "send_manus_message",
      "send_greenapi_message",
      "send_green_api_message",
    ])
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (actionStepError) {
    throw actionStepError;
  }

  const integrationId =
    actionStep?.configuration?.green_api_integration_id ||
    actionStep?.configuration?.integration_id ||
    carmenStep.configuration?.carmen_integration_id ||
    null;

  let integrationQuery = supabase
    .from("tenant_integrations")
    .select("id, user_id, integration_type, settings")
    .eq("tenant_id", tenantId)
    .eq("is_active", true);
  integrationQuery = integrationId
    ? integrationQuery.eq("id", integrationId)
    : integrationQuery
        .in("integration_type", [
          "green_api",
          "greenapi",
          "manus_wa",
          "manuswa",
        ])
        .order("created_at", { ascending: false })
        .limit(1);
  const { data: integrations, error: integrationError } =
    await integrationQuery;
  if (integrationError) {
    throw integrationError;
  }
  return integrations?.[0] ?? null;
}

export async function isPrimaryCarmenIntegration(
  supabase: any,
  tenantId: string,
  integration: { integration_type?: string | null; settings?: any },
): Promise<boolean> {
  const { data: manus, error } = await supabase
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const type =
    integration.integration_type === "manuswa"
      ? "manus_wa"
      : integration.integration_type;
  return (
    resolveCarmenConnectionRole(
      { integration_type: type, settings: integration.settings },
      { tenantHasActiveManus: Boolean(manus?.id) },
    ) === "primary"
  );
}
