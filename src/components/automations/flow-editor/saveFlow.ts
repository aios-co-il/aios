import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import type { FlowNodeData } from "../FlowNode";
import type { FlowEditorNode } from "./types";

export interface SaveFlowInput {
  automationId: string;
  tenantId: string;
  name: string;
  active: boolean;
  nodes: Array<FlowNodeData>;
  rfNodes: Array<FlowEditorNode>;
}

function stepRows(input: SaveFlowInput) {
  // Sync positions from React Flow
  const positions: Record<string, { x: number; y: number }> = {};
  input.rfNodes.forEach((n) => {
    positions[n.id] = n.position;
  });
  return input.nodes.map((n, idx) => ({
    id: n.id,
    automation_id: input.automationId,
    tenant_id: input.tenantId,
    step_type: n.step_type,
    action_type: n.action_type || null,
    label: n.label || null,
    configuration: {
      ...n.configuration,
      ...(n.switch_branches ? { switch_branches: n.switch_branches } : {}),
    },
    position_x: Math.round(positions[n.id]?.x ?? n.position_x),
    position_y: Math.round(positions[n.id]?.y ?? n.position_y),
    sort_order: idx,
    parent_step_id: n.parent_step_id || null,
    condition_branch: n.condition_branch || null,
  }));
}

/**
 * Saves the flow inside the tenant: automation name/state/trigger, then
 * replaces its steps. Throws when no trigger kind is chosen.
 */
export async function saveFlow(input: SaveFlowInput) {
  const { automationId, tenantId } = input;
  const triggerNode = input.nodes.find((n) => n.step_type === "trigger");
  const flowTriggerType = triggerNode?.action_type || undefined;
  if (!triggerNode?.action_type) {
    throw new Error("בחר סוג טריגר לפני שמירה");
  }
  // First prepare the steps data before deleting
  const stepsToInsert = stepRows(input);
  const { error: updateError } = await supabase
    .from("automations")
    .update({
      name: input.name,
      active: input.active,
      is_flow: true,
      trigger_type: flowTriggerType,
      // is_flow is missing from the generated types
    } as TablesUpdate<"automations">)
    .eq("id", automationId)
    .eq("tenant_id", tenantId)
    .select("id")
    .single();
  if (updateError) {
    throw updateError;
  }
  const { error: deleteError } = await supabase
    .from("automation_flow_steps")
    .delete()
    .eq("automation_id", automationId)
    .eq("tenant_id", tenantId);
  if (deleteError) {
    throw deleteError;
  }
  if (stepsToInsert.length > 0) {
    const { error } = await supabase
      .from("automation_flow_steps")
      .insert(stepsToInsert);
    if (error) {
      console.error(
        "Save steps error:",
        error,
        "Steps data:",
        JSON.stringify(stepsToInsert),
      );
      throw error;
    }
  }
}
