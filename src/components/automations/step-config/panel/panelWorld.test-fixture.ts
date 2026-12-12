/** Seeded scenarios and a recording backend for the StepConfigPanel characterization test. */
import { LEAD_ACTION_TYPES } from "../../leadActions";
import { MAILING_ACTION_TYPES } from "../../mailingActions";
import { ACTION_OPTIONS, TRIGGER_OPTIONS } from "../../stepConfigOptions";
import type { FlowNodeData } from "../../FlowNode";

export const log: Array<string> = [];
export const world: { tenantId: string | undefined } = { tenantId: "tenant-1" };

export function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function pick<T>(next: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(next() * items.length)];
}

const STEP_TYPES = [
  "trigger",
  "action",
  "trigger",
  "action",
  "trigger",
  "action",
  "delay",
  "condition",
  "switch",
  "merge",
  "loop",
  "code",
  "error_branch",
  "agent",
  "mystery",
];
const TRIGGERS = [
  ...TRIGGER_OPTIONS.map((o) => o.value),
  "unknown_trigger",
  "",
];
const ACTIONS = [
  ...ACTION_OPTIONS.map((o) => o.value),
  ...LEAD_ACTION_TYPES,
  ...MAILING_ACTION_TYPES,
  "send_manus_message",
  "send_meta_whatsapp_message",
  "unknown_action",
];

const VALUES: Record<string, ReadonlyArray<unknown>> = {
  telegram_bot_token: ["123:abc", ""],
  telegram_keyword: ["/start", ""],
  email_subject_filter: ["הזמנה"],
  email_sender_filter: ["a@b.co"],
  sheet_id: ["sheet-1"],
  sheet_name: ["Sheet2"],
  calendar_title_filter: ["פגישה"],
  schedule_time: ["09:15", ""],
  schedule_day: ["0", "6"],
  schedule_day_of_month: [5, 0],
  inactive_days: [3, 0],
  webhook_secret: ["s3cr3t", ""],
  client_id: ["c-2", "c-missing"],
  stripe_event: ["customer.subscription.deleted"],
  condition_field: ["status", "email"],
  condition_operator: ["is_empty", "is_not_empty", "contains", "equals"],
  condition_value: ["7"],
  switch_field: ["source"],
  switch_branches: [["א", "ב"], []],
  input_count: [4, 0],
  loop_field: ["items"],
  code: ["return {}"],
  url: ["https://x.example"],
  telegram_chat_id: ["{{chat_id}}"],
  message_template: ["שלום ", ""],
  telegram_parse_mode: ["Markdown"],
  prompt_template: ["do it"],
  agent_profile: ["manus-max"],
  include_context: [true, false],
  task_id: ["t-1"],
  entity: ["lead", "task", "client", ""],
  status: ["new", "st-9"],
  status_field: ["pipeline_stage", "response_status", null],
  fire_status_triggers: [true, false],
  lead_source: ["facebook", "any"],
};

function configuration(next: () => number): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  for (const key of Object.keys(VALUES)) {
    if (next() < 0.45) {
      config[key] = pick(next, VALUES[key]);
    }
  }
  return config;
}

export function scenario(seed: number) {
  const next = rng(seed);
  const stepType = STEP_TYPES[seed % STEP_TYPES.length];
  const actionType =
    stepType === "trigger"
      ? pick(next, TRIGGERS)
      : stepType === "action"
        ? pick(next, ACTIONS)
        : next() < 0.2
          ? pick(next, ACTIONS)
          : undefined;
  const node: FlowNodeData = {
    id: `node-${seed}`,
    step_type: stepType,
    action_type: actionType,
    label: next() < 0.5 ? `צעד ${seed}` : undefined,
    configuration: next() < 0.1 ? undefined : configuration(next),
    position_x: 0,
    position_y: 0,
    sort_order: 0,
  } as FlowNodeData;
  const trigger: FlowNodeData = {
    id: "t",
    step_type: "trigger",
    action_type: pick(next, TRIGGERS),
    configuration: configuration(next),
    position_x: 0,
    position_y: 0,
    sort_order: 0,
  } as FlowNodeData;
  const allNodes =
    next() < 0.3 ? undefined : next() < 0.8 ? [trigger, node] : [node];
  const automationId = next() < 0.7 ? `auto-${seed % 5}` : undefined;
  const automationName = next() < 0.5 ? "שם" : undefined;
  const tenantId = next() < 0.85 ? `tenant-${seed % 3}` : undefined;
  return { node, allNodes, automationId, automationName, tenantId, next };
}

export const CLIENTS = [
  { id: "c-1", name: "לקוח", contact_name: null, phone: "050" },
  { id: "c-2", name: null, contact_name: "איש קשר", phone: null },
  { id: "c-3", name: null, contact_name: null, phone: null },
];
