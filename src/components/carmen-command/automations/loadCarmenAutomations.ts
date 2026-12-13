import { supabase } from "@/integrations/supabase/client";
import {
  CARMEN_SESSION_TYPE,
  groupSteps,
  integrationIdsOf,
  pickCarmenAutomations,
  toCarmenAutomationRow,
  type CarmenAutomationRow,
} from "./carmenAutomationRows";
import { connectionLabel } from "@/lib/whatsappConnectionLabel";

/** Read the tenant's Carmen automations with their keywords and connection labels. */
export async function loadCarmenAutomations(
  tenantId: string | null,
): Promise<Array<CarmenAutomationRow>> {
  if (!tenantId) {
    return [];
  }

  const [
    { data: autos, error: autosError },
    { data: steps, error: stepsError },
  ] = await Promise.all([
    supabase
      .from("automations")
      .select(
        "id, name, description, active, trigger_type, configuration, created_at",
      )
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),
    supabase
      .from("automation_flow_steps")
      .select("automation_id, step_type, configuration")
      .eq("tenant_id", tenantId)
      .eq("action_type", CARMEN_SESSION_TYPE),
  ]);
  if (autosError) {
    throw autosError;
  }
  if (stepsError) {
    throw stepsError;
  }

  const stepsByAutomation = groupSteps(steps || []);
  const carmenAutos = pickCarmenAutomations(autos || [], stepsByAutomation);
  const integrationIds = [
    ...new Set(
      carmenAutos.flatMap((a) =>
        integrationIdsOf(stepsByAutomation.get(a.id) || []),
      ),
    ),
  ];
  const labels = await loadConnectionLabels(integrationIds);

  return carmenAutos.map((a) =>
    toCarmenAutomationRow(a, stepsByAutomation.get(a.id) || [], labels),
  );
}

/** Label each WhatsApp connection id (no ids, no read). */
async function loadConnectionLabels(integrationIds: Array<string>) {
  const labels = new Map<string, string>();
  if (integrationIds.length === 0) {
    return labels;
  }
  const { data: integrations, error } = await supabase
    .from("tenant_integrations")
    .select("id, integration_type, display_name, instance_id, settings")
    .in("id", integrationIds);
  if (error) {
    throw error;
  }
  for (const c of integrations || []) {
    labels.set(c.id, connectionLabel(c));
  }
  return labels;
}
