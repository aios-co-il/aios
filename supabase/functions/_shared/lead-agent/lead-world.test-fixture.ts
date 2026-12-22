import type { Row } from "../testing/fake-supabase-rows.ts";

export const ORG = "11111111-1111-4111-8111-111111111111";
export const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
export const LEAD = "33333333-3333-4333-8333-333333333333";
export const LINE = "44444444-4444-4444-8444-444444444444";
export const AGENT = "55555555-5555-4555-8555-555555555555";
export const OWNER = "66666666-6666-4666-8666-666666666666";
export const PHONE = "972501234567";
export const NOW = Date.now();

/** The rows of an org whose sales agent is switched on, with one new lead. */
export function salesOrg(): Record<string, Array<Row>> {
  return {
    automation_flow_steps: [
      {
        tenant_id: ORG,
        automation_id: "auto-1",
        step_type: "trigger",
        action_type: "carmen_whatsapp_session",
        configuration: {
          agent_id: AGENT,
          carmen_scope_mode: "tenant_leads",
          carmen_integration_id: LINE,
          carmen_instructions: "לדבר על ייעוץ בלבד",
          carmen_lead_first_message: "היי {{name}}, תודה שפנית!",
        },
      },
    ],
    automations: [{ id: "auto-1", tenant_id: ORG, active: true }],
    tenant_integrations: [
      {
        id: LINE,
        tenant_id: ORG,
        user_id: OWNER,
        integration_type: "manus_wa",
        is_active: true,
        settings: {},
      },
      {
        id: "llm-1",
        tenant_id: ORG,
        integration_type: "llm",
        is_active: true,
        settings: { openai_api_key: "org-key" },
      },
    ],
    leads: [
      {
        id: LEAD,
        tenant_id: ORG,
        contact_name: "דנה כהן",
        company_name: "סטודיו דנה",
        phone: "050-1234567",
        status: "new",
        source: "facebook",
        campaign_name: null,
        notes: null,
        created_at: new Date(NOW - 60_000).toISOString(),
        archived_at: null,
        agent_first_message_at: null,
        response_status: null,
        agent_follow_up_step: 0,
        meeting_date: null,
        meeting_time: null,
        meeting_location: null,
        meeting_set_date: null,
        agent_meeting_reminder_for: null,
      },
    ],
    lead_statuses: [
      { tenant_id: ORG, status_key: "no_answer", label: "אין מענה" },
      { tenant_id: ORG, status_key: "nr", label: "לא רלוונטי" },
    ],
    lead_pipeline_stages: [stage("new", "חדש"), stage("contacted", "נוצר קשר")],
    ai_agents: [
      {
        id: AGENT,
        tenant_id: ORG,
        active: true,
        name: "נועה",
        engine: "gpt-5",
        talent: null,
        system_prompt: "הנחיות העסק",
        writing_style: null,
      },
    ],
    tenant_agent_approval_settings: [
      { tenant_id: ORG, outbound_requires_approval: false },
    ],
    tenant_users: [{ id: "m-1", tenant_id: ORG, user_id: OWNER }],
    chat_messages: [],
    agent_approval_queue: [],
  };
}

function stage(key: string, label: string): Row {
  return { tenant_id: ORG, is_active: true, stage_key: key, label };
}

/** One stored WhatsApp message of the lead's private chat, `minutesAgo` before NOW. */
export function message(
  direction: "inbound" | "outbound",
  text: string,
  minutesAgo: number,
  extra: Row = {},
): Row {
  return {
    id: `${direction}-${minutesAgo}-${text}`,
    tenant_id: ORG,
    integration_id: LINE,
    sender_phone: PHONE,
    group_id: null,
    direction,
    message_text: text,
    send_kind: null,
    created_at: new Date(NOW - minutesAgo * 60_000).toISOString(),
    ...extra,
  };
}
