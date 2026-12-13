// Random flows for the trigger-automation handler characterization: a trigger
// step and a tree of control and action steps with configs that reach every
// branch of the step dispatch (agent text placeholders included).
import { picker } from "../_shared/fb-insights/seeded-random.test-fixture.ts";

type Pick = ReturnType<typeof picker>;
type Step = Record<string, unknown>;

const TEMPLATE = [
  "שלום {{contact_name}}",
  "{{agent_output}}",
  "סיכום: {{previous_step_output}}",
  "{{agent_output}} / {{previous_step_output}}",
  "קודם: {{previous_step_output}} {{previous_step_output}}",
  undefined,
];

const ACTIONS: Record<string, (p: Pick) => Record<string, unknown>> = {
  agent: (p) => ({
    agent_id: p.pick(["agent-1", "agent-1", "agent-1", undefined]),
    prompt: "סכם",
  }),
  send_greenapi_message: (p) => ({
    message_template: p.pick(TEMPLATE),
    phone_field: "phone",
  }),
  send_manus_message: (p) => ({ message_template: p.pick(TEMPLATE) }),
  send_meta_whatsapp_message: (p) => ({
    message_template: p.pick(TEMPLATE),
    send_mode: p.pick(["template", "text"]),
    template_name: "lead_alert",
    template_language: "he",
    phone_mode: "manual",
    manual_phone: "972501234567",
    template_variables: p.pick([
      ["{{agent_output}}", null, "{{previous_step_output}}"],
      undefined,
    ]),
  }),
  send_whatsapp: (p) => ({ message_template: p.pick(TEMPLATE) }),
  webhook: () => ({ url: "https://hooks.test/in", method: "POST" }),
  add_lead_update: (p) => ({
    update_text: p.pick(["עודכן {{agent_output}}", undefined]),
    update_template: p.pick(["עדכון {{contact_name}}", undefined]),
  }),
  add_client_update: (p) => ({ update_template: p.pick(["עדכון", undefined]) }),
  create_task: () => ({ title: "משימה {{contact_name}}" }),
  create_lead: () => ({ name_field: "contact_name" }),
  send_signature: () => ({ template_id: "sig-1" }),
  update_status: (p) => ({
    status: p.pick(["contacted", undefined]),
    fire_status_triggers: p.chance(0.5),
    date_field: p.pick(["meeting_date", undefined]),
  }),
  create_manychat_subscriber: () => ({}),
  send_greenapi_to_campaigner: () => ({ message_template: "ליד חדש" }),
  send_telegram: (p) => ({ message_template: p.pick(TEMPLATE) }),
  email: (p) => ({
    subject_template: p.pick(TEMPLATE),
    body_template: p.pick(TEMPLATE),
    email_recipients: [{ type: "email_manual", email: "a@b.test" }],
  }),
  run_manus_task: () => ({ prompt: "בדוק" }),
  send_manus_direct: () => ({ message: "היי" }),
  add_to_mailing_list: () => ({ list_id: "list-1" }),
  add_lead_tag: () => ({ tag: "חם" }),
  mystery_action: () => ({}),
};

// Agents feed the text placeholders of the send steps, so they come up often.
const FAVOURED = [
  ...Object.keys(ACTIONS),
  "agent",
  "agent",
  "agent",
  "send_greenapi_message",
  "send_meta_whatsapp_message",
  "send_whatsapp",
  "email",
];

const CONTROL: Record<string, (p: Pick) => Record<string, unknown>> = {
  condition: (p) => ({
    condition_field: p.pick(["status", "phone", "missing"]),
    condition_operator: p.pick([
      "equals",
      "not_equals",
      "contains",
      "is_empty",
    ]),
    condition_value: p.pick(["new", "050", ""]),
  }),
  switch: (p) => ({
    switch_field: "status",
    switch_branches: p.pick([["new", "won"], []]),
  }),
  merge: () => ({}),
  loop: () => ({ loop_field: "items" }),
  code: (p) => ({
    code: p.pick(["return { x: 1 };", "throw new Error('bad')", ""]),
  }),
  error_branch: () => ({}),
  delay: (p) => ({ delay_value: p.pick([0, 5]), delay_unit: "minutes" }),
};

const BRANCHES: Record<string, Array<string | null>> = {
  condition: ["true", "false"],
  switch: ["branch_new", "branch_won", "default"],
  loop: ["loop_body", "loop_done"],
  error_branch: ["success", "error"],
};

/** A flow: one trigger step, then 1-7 steps each hanging off an earlier one. */
export function flowSteps(
  p: Pick,
  automationId: string,
  triggerType: string,
): Array<Step> {
  const steps: Array<Step> = [
    {
      id: `${automationId}-s0`,
      automation_id: automationId,
      step_type: "trigger",
      action_type: p.pick([
        triggerType,
        triggerType,
        "lead_created",
        "carmen_whatsapp_session",
        null,
      ]),
      configuration: p.pick([
        {},
        {},
        { source_filter: "facebook" },
        { carmen_session_mode: true },
        null,
      ]),
      sort_order: 0,
      parent_step_id: null,
    },
  ];
  const size = p.pick([1, 2, 3, 4, 5, 7]);
  for (let i = 1; i <= size; i += 1) {
    const parent = steps[Math.floor(p.pick([0, 0.5, 0.9]) * steps.length)];
    const isControl = p.chance(0.3);
    const kind = p.pick(isControl ? Object.keys(CONTROL) : FAVOURED);
    const parentType = String(parent.step_type);
    steps.push({
      id: `${automationId}-s${i}`,
      automation_id: automationId,
      step_type: isControl ? kind : p.pick(["action", "action", "agent"]),
      action_type: isControl ? null : kind,
      configuration: (isControl ? CONTROL : ACTIONS)[kind](p),
      sort_order: i,
      parent_step_id: p.chance(0.9) ? parent.id : null,
      condition_branch: BRANCHES[parentType]
        ? p.pick(BRANCHES[parentType])
        : null,
    });
  }
  return steps;
}
