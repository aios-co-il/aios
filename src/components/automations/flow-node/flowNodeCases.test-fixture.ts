import type { FlowNodeData } from "@/components/automations/FlowNode";

type Config = Record<string, unknown>;

const STEP_TYPES = [
  "trigger",
  "action",
  "condition",
  "switch",
  "delay",
  "agent",
  "whatsapp_session",
  "merge",
  "loop",
  "code",
  "error_branch",
  "mystery",
];

const ACTION_TYPES = [
  undefined,
  "",
  "send_whatsapp",
  "send_greenapi_message",
  "send_meta_whatsapp_message",
  "send_manus_message",
  "scheduled_daily",
  "agent",
  "lead_created",
  "facebook_lead_form",
  "unknown_action",
];

const CONFIGS: Array<Config> = [
  {},
  { delay_value: 5, delay_unit: "hours" },
  { delay_value: 0, delay_unit: "minutes" },
  { delay_value: 2, delay_unit: "days" },
  { loop_field: "lead.items" },
  { code: "return items.map((item) => item.json.value * 2);" },
  { code: "x" },
  { input_count: 3 },
  { input_count: 0 },
  { skin_slugs: ["sales", "support", "vip", "extra"] },
  { skin_slugs: [] },
  { skin_slugs: "sales" },
  {
    message_template:
      "שלום {{lead.name}}, תודה שפנית אלינו! נחזור אליך בהקדם האפשרי",
  },
  { template_name: "welcome_v2", message: "ignored" },
  { message: 12345 },
  { hour: 7, minute: 5 },
  { hour: 0 },
  { hour: 23, minute: 59 },
];

let counter = 0;

function node(
  stepType: string,
  actionType: string | undefined,
  configuration: Config,
  extra: Partial<FlowNodeData> = {},
): FlowNodeData {
  counter += 1;
  return {
    id: `n${counter}`,
    step_type: stepType as FlowNodeData["step_type"],
    action_type: actionType,
    configuration,
    position_x: 0,
    position_y: 0,
    sort_order: counter,
    ...extra,
  };
}

export interface NodeCase {
  node: FlowNodeData;
  selected: boolean;
  withDisconnect: boolean;
}

/** Every step type with every action type, plus each config on each step type. */
export function nodeCases(): Array<NodeCase> {
  counter = 0;
  const cases: Array<NodeCase> = [];
  STEP_TYPES.forEach((step, s) => {
    ACTION_TYPES.forEach((action, a) => {
      cases.push({
        node: node(
          step,
          action,
          {},
          a % 3 === 0 ? { parent_step_id: "p1" } : {},
        ),
        selected: (s + a) % 2 === 0,
        withDisconnect: a % 2 === 0,
      });
    });
    CONFIGS.forEach((config, c) => {
      const action = ACTION_TYPES[(s + c) % ACTION_TYPES.length];
      cases.push({
        node: node(step, action, config, {
          parent_step_id: c % 2 ? "p" : null,
        }),
        selected: c % 3 === 0,
        withDisconnect: true,
      });
    });
  });
  return cases.concat(specialCases());
}

function specialCases(): Array<NodeCase> {
  const base = { selected: false, withDisconnect: true };
  return [
    {
      ...base,
      node: node("action", "send_whatsapp", {}, { label: "תווית משלי" }),
    },
    {
      ...base,
      node: node("switch", undefined, {}, { switch_branches: ["א", "ב", "ג"] }),
    },
    { ...base, node: node("switch", undefined, {}, { switch_branches: [] }) },
    {
      ...base,
      node: node("merge", undefined, { input_count: 4 }, { label: "" }),
    },
    { ...base, node: node("agent", "agent", { skin_slugs: ["a"] }) },
    {
      ...base,
      node: node(
        "trigger",
        "scheduled_daily",
        { hour: 9, minute: 30 },
        { parent_step_id: "p" },
      ),
    },
    {
      ...base,
      node: node("delay", undefined, { delay_value: "3", delay_unit: "weird" }),
    },
  ];
}
