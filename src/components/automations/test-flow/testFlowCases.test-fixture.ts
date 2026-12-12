/** The automations, data and edge-function outcomes the test-flow dialog test runs against. */
import type { TestFlowWorld } from "./testFlowWorld.test-fixture";

const FB_STEP_CONFIG = {
  facebook_form_id: "f-1",
  facebook_form_name: "טופס קיץ",
  facebook_integration_id: "fb-int",
  facebook_form_fields: [
    { type: "PHONE", label: "טלפון", key: "phone" },
    { type: "FULL_NAME", label: "", key: "full_name" },
    { type: "work_email", label: "מייל", key: "email" },
    { type: "COMPANY_NAME", label: "חברה", key: "company" },
    { type: "", label: "עיר", key: "city" },
  ],
};

export const CASES: Array<[string, TestFlowWorld]> = [
  [
    "lead, no step",
    { triggerType: "lead_created", leads: "rows", trigger: "ok" },
  ],
  [
    "fb form step, sync ok, mixed runs",
    {
      triggerType: "lead_created",
      step: { action_type: "lead_created", configuration: FB_STEP_CONFIG },
      leads: "rows",
      sync: "ok",
      trigger: "mixed",
    },
  ],
  [
    "fb form, sync data error, run error",
    {
      triggerType: "inbound_webhook_lead",
      autoConfig: FB_STEP_CONFIG,
      leads: "none",
      sync: "dataError",
      trigger: "error",
    },
  ],
  [
    "fb form, sync error, run throws",
    {
      triggerType: "custom",
      step: {
        action_type: "inbound_webhook_lead",
        configuration: FB_STEP_CONFIG,
      },
      leads: "rows",
      sync: "error",
      trigger: "throw",
    },
  ],
  [
    "webhook, no fb fields",
    {
      triggerType: "inbound_webhook_lead",
      autoConfig: { facebook_form_name: "טופס" },
      leads: "rows",
      trigger: "ok",
    },
  ],
  [
    "whatsapp group step",
    {
      triggerType: "custom",
      step: {
        action_type: "whatsapp_message_received",
        configuration: {
          source_filter: "group",
          group_id: "g-1",
          connection_user_id: "u-1",
          keyword: "שלום",
        },
      },
      leads: "rows",
      message: "group",
      trigger: "ok",
    },
  ],
  [
    "whatsapp tagged, no message",
    {
      triggerType: "whatsapp_message_received",
      autoConfig: { source_filter: "tagged_contact" },
      leads: "none",
      message: "none",
      trigger: "error",
    },
  ],
  [
    "whatsapp all, lead message",
    {
      triggerType: "whatsapp_message_received",
      autoConfig: { source_filter: "all" },
      leads: "rows",
      message: "lead",
      trigger: "throw",
    },
  ],
  [
    "leads read fails",
    { triggerType: "lead_created", leads: "error", trigger: "ok" },
  ],
  [
    "automation read fails",
    { triggerType: null, automationError: true, leads: "rows", trigger: "ok" },
  ],
];
