/** Saved flow steps covering every branch kind the editor draws edges for. */
function step(
  id: string,
  step_type: string,
  parent: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    step_type,
    action_type: null,
    label: null,
    configuration: {},
    position_x: 100 + id.length * 10,
    position_y: 50 + id.charCodeAt(1) * 3,
    sort_order: id.charCodeAt(1) - 48,
    parent_step_id: parent,
    condition_branch: null,
    ...extra,
  };
}

export const FLOW_STEPS = [
  step("s0", "trigger", null, { action_type: "manual_command" }),
  step("s1", "condition", "s0", { configuration: '{"field":"x"}' }),
  step("s2", "action", "s1", { condition_branch: "true", label: "שלח" }),
  step("s3", "switch", "s1", {
    condition_branch: "false",
    configuration: { switch_branches: ["א", "ב"] },
  }),
  step("s4", "delay", "s3", { condition_branch: "א" }),
  step("s5", "loop", "s3", { configuration: "not json", position_x: null }),
  step("s6", "code", "s5", { condition_branch: "done" }),
  step("s7", "agent", "s5", { position_y: "12", sort_order: null }),
  step("s8", "error_branch", "s7", { configuration: "[1]" }),
  step("s9", "merge", "s8", { condition_branch: "error" }),
  step("sa", "whatsapp_session", "s8"),
  step("sb", "action", "s9"),
  step("sc", "action", "missing", { configuration: null }),
  step("sd", "trigger", null, { action_type: "lead_created" }),
];
