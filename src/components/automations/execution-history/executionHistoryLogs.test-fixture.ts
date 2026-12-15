import { LEAD_ACTION_LABELS } from "../leadActions";
import { MAILING_ACTION_LABELS } from "../mailingActions";

const ACTIONS = [
  "agent",
  "send_whatsapp",
  "send_greenapi_message",
  "send_meta_whatsapp_message",
  "send_manus_message",
  "send_greenapi_to_campaigner",
  "webhook",
  "add_lead_update",
  "add_client_update",
  "create_task",
  "send_signature",
  ...Object.keys(MAILING_ACTION_LABELS),
  ...Object.keys(LEAD_ACTION_LABELS),
  "create_lead",
  "create_manychat_subscriber",
  "update_status",
  "carmen_whatsapp_session",
  "mystery_action",
];

/** One step per known action type, alternating success, with outputs. */
function allSteps() {
  return ACTIONS.map((action_type, i) => ({
    action_type,
    success: i % 3 !== 1,
    error: i % 3 === 1 ? `שגיאה ${i}` : undefined,
    response: i % 4 === 3 ? null : { output: i % 2 ? `פלט ${i}` : undefined },
  }));
}

const AGENT_STEPS = [
  {
    action_type: "agent",
    success: true,
    response: { output: "סיכום\nשורה שנייה", command_text: "בדוק ליד" },
  },
  {
    action_type: "agent",
    success: false,
    error: "timeout",
    response: { message: "partial" },
  },
  { action_type: "agent", success: false, error: "no key", response: null },
  { action_type: "agent", success: true, error: "kept quiet", response: null },
  {
    action_type: "send_whatsapp",
    success: true,
    response: { subscriber_id: "sub-9", message_sent: true },
  },
  {
    action_type: "send_greenapi_message",
    success: false,
    error: "no line",
    response: { message_sent: false },
  },
  { action_type: "send_meta_whatsapp_message", success: true, response: {} },
  {
    action_type: "send_manus_message",
    success: true,
    response: { message_sent: true },
  },
];

function log(id: string, row: Record<string, unknown>) {
  return {
    id,
    automation_id: "auto-1",
    triggered_at: "2026-12-10T08:15:30Z",
    success: true,
    execution_time_ms: null,
    error_message: null,
    payload: null,
    response: null,
    ...row,
  };
}

const FULL = [
  log("l1", {
    execution_time_ms: 1234,
    payload: {
      contact_name: "דנה",
      company_name: "אקמה",
      phone: "0501234567",
      lead_id: "lead-1",
      test: true,
    },
    response: { flow: true, steps: AGENT_STEPS, agent_output: "hidden" },
  }),
  log("l2", {
    success: false,
    error_message: "provider down",
    payload: { phone: "0529999999" },
    response: { flow: true, steps: allSteps() },
  }),
  log("l3", {
    triggered_at: null,
    response: { status: "ok", agent_output: "תשובת סוכן" },
  }),
  log("l4", {
    execution_time_ms: 0,
    payload: { contact_name: "רון" },
    response: { flow: true, steps: [], agent_output: "רק סיכום" },
  }),
  log("l5", {
    success: false,
    payload: { lead_id: "lead-2" },
    error_message: "late failure",
    response: { ok: false },
  }),
  log("l6", {
    success: null,
    payload: {},
    response: { flow: false, steps: AGENT_STEPS },
  }),
  log("l7", { success: false, payload: null }),
];

export const LOG_SETS = {
  full: FULL,
  empty: [],
  oneFailed: [FULL[4]],
  noFailed: [FULL[0], FULL[2]],
};

export type LogSet = keyof typeof LOG_SETS;
