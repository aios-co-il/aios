import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { AutomationFlowStepRow } from "../tool-contracts-marketing.ts";
import { readAutomationStepSummary } from "../tool-storage-contracts.ts";

type GetAutomationDetailsArgs = {
  automation_id?: string;
  name_search?: string;
};

export async function executeGetAutomationDetails(
  args: GetAutomationDetailsArgs,
  context: ToolExecutionContext,
) {
  const input = getAutomationDetailsInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let automationId = input.automation_id;
  if (!automationId && args.name_search) {
    const { data: found, error: lookupError } = await supabase
      .from("automations")
      .select("id")
      .in("tenant_id", accessibleTenantIds)
      .ilike("name", `%${args.name_search}%`)
      .limit(1)
      .maybeSingle();
    if (lookupError) {
      throw lookupError;
    }
    automationId = found?.id;
  }
  if (!automationId) {
    return { error: "automation_id או name_search נדרש" };
  }
  const { data: auto, error } = await supabase
    .from("automations")
    .select(
      "id, name, description, active, trigger_type, configuration, is_flow, created_at, updated_at",
    )
    .eq("id", automationId)
    .in("tenant_id", accessibleTenantIds)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!auto) {
    return { error: "אוטומציה לא נמצאה" };
  }
  const { data: steps, error: stepsError } = await supabase
    .from("automation_flow_steps")
    .select(
      "id, step_type, action_type, label, configuration, sort_order, parent_step_id, condition_branch, position_x, position_y",
    )
    .eq("automation_id", automationId)
    .order("sort_order", { ascending: true });
  if (stepsError) {
    throw stepsError;
  }
  const stepRows: Array<AutomationFlowStepRow> = steps || [];
  return {
    automation: auto,
    steps: stepRows.map((s) => {
      const configuration = readAutomationStepSummary(s.configuration);
      return {
        id: s.id,
        step_type: s.step_type,
        action_type: s.action_type,
        label: s.label,
        sort_order: s.sort_order,
        parent_step_id: s.parent_step_id,
        condition_branch: s.condition_branch,
        skin_slugs: configuration.skin_slugs || null,
        step_instruction: configuration.step_instruction || null,
        agent_id: configuration.agent_id || null,
        facebook_form_id: configuration.facebook_form_id || null,
        config_keys: s.configuration ? Object.keys(s.configuration) : [],
      };
    }),
    steps_count: steps?.length || 0,
  };
}

/** Fields consumed by getAutomationDetails; parse once before executing the tool. */
const getAutomationDetailsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    automation_id: optionalToolTextSchema,
  }),
);
