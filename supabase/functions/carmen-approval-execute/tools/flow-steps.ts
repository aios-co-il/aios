import { z } from "npm:zod@3.25.76";
import { textOr } from "./input-text.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { pickCarmenAgent } from "../../_shared/carmen/carmen-agent.ts";

/** Carmen, or else any active agent of the tenant, for a flow's agent steps. */
export async function findStepAgent(
  supabase: SupabaseClient,
  tenantId: string,
) {
  const { data: agents } = await supabase
    .from("ai_agents")
    .select("id,name,is_carmen,created_at")
    .eq("tenant_id", tenantId)
    .eq("active", true);
  return pickCarmenAgent(agents) ?? agents?.[0];
}

/** One step of an approved flow spec, as the model wrote it. */
export interface FlowStepInput {
  type?: unknown;
  config?: unknown;
  skin?: unknown;
  instruction?: unknown;
  action_type?: unknown;
  label?: unknown;
}

interface FlowStepsSpec {
  // The approved input's automation_id, copied as given.
  automationId: unknown;
  tenantId: string;
  triggerType: string;
  triggerConfig: unknown;
  steps: Array<FlowStepInput>;
  agentId: string | null;
}

/** An automation_flow_steps row. */
interface FlowStepRow {
  id: string;
  automation_id: unknown;
  tenant_id: string;
  step_type: string;
  action_type: string | null;
  configuration: unknown;
  position_x: number;
  position_y: number;
  sort_order: number;
  parent_step_id: string | null;
  condition_branch: null;
  label: string;
}

/** automation_flow_steps rows: the trigger, then up to 20 steps chained one under the other. */
export function buildFlowStepRows(spec: FlowStepsSpec): Array<FlowStepRow> {
  const stepRows: Array<FlowStepRow> = [];
  const trigId = crypto.randomUUID();
  stepRows.push({
    id: trigId,
    automation_id: spec.automationId,
    tenant_id: spec.tenantId,
    step_type: "trigger",
    action_type: spec.triggerType,
    configuration: spec.triggerConfig || {},
    position_x: 400,
    position_y: 60,
    sort_order: 0,
    parent_step_id: null,
    condition_branch: null,
    label: "טריגר",
  });
  let parent = trigId,
    sort = 0,
    y = 60;
  for (const s of spec.steps.slice(0, 20)) {
    sort++;
    y += 130;
    const id = crypto.randomUUID();
    const type = String(s.type || "agent");
    let action_type: string | null = null;
    let config =
      s.config && typeof s.config === "object" ? { ...s.config } : {};
    if (type === "agent") {
      action_type = "agent";
      config = {
        agent_id: spec.agentId,
        skin_slugs: s.skin ? [String(s.skin)] : [],
        step_instruction: s.instruction || "",
        ...config,
      };
    } else if (type === "action") {
      action_type = s.action_type ? String(s.action_type) : "notification";
    }
    stepRows.push({
      id,
      automation_id: spec.automationId,
      tenant_id: spec.tenantId,
      step_type: type,
      action_type,
      configuration: config,
      position_x: 400,
      position_y: y,
      sort_order: sort,
      parent_step_id: parent,
      condition_branch: null,
      label: textOr(s.label, type),
    });
    parent = id;
  }
  return stepRows;
}

/** Validate retained approved entries without inventing replacement actions. */
export function flowStepSpecs(
  steps: Array<unknown>,
): Array<FlowStepInput> | null {
  const parsed = flowStepsSchema.safeParse(steps.slice(0, 20));
  if (!parsed.success) {
    console.warn(
      "[carmen-approval-execute] invalid approved flow steps",
      parsed.error.issues.map((issue) => issue.path.join(".")),
    );
    return null;
  }

  return parsed.data;
}

const flowStepsSchema = z.array(
  z
    .object({
      type: z.unknown().optional(),
      config: z.unknown().optional(),
      skin: z.unknown().optional(),
      instruction: z.unknown().optional(),
      action_type: z.unknown().optional(),
      label: z.unknown().optional(),
    })
    .passthrough(),
);
