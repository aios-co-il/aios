// Payloads and automation rows for the trigger-automation handler
// characterization scenarios.
import { picker } from "../_shared/fb-insights/seeded-random.test-fixture.ts";
import { TENANT } from "./handler-scenarios.test-fixture.ts";

export const TRIGGERS = [
  "lead_created",
  "lead_status_changed",
  "whatsapp_message_received",
  "facebook_lead_form",
  "ad_account_billing_issue",
];
export const LEGACY = [
  "send_greenapi_message",
  "webhook",
  "create_task",
  "agent",
  "send_whatsapp",
  "mystery",
];

export function payload(p: ReturnType<typeof picker>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  function put(key: string, value: unknown) {
    if (p.chance(0.5)) {
      data[key] = value;
    }
  }
  put("lead_id", "lead-1");
  put("phone", "0501234567");
  put("contact_name", "דנה");
  put("status", p.pick(["new", "won"]));
  put("status_kind", p.pick(["open", "won", undefined]));
  put("facebook_leadgen_id", "lg-1");
  put("test", true);
  put("client_id", "client-1");
  put("new_status", "contacted");
  put("items", [1, 2]);
  put("client_phone", "0529999999");
  return data;
}

export function automation(
  p: ReturnType<typeof picker>,
  id: string,
  triggerType: string,
) {
  return {
    id,
    tenant_id: TENANT,
    name: `אוטומציה ${id}`,
    is_active: true,
    is_flow: p.chance(0.75),
    trigger_type: triggerType,
    action_type: p.pick(LEGACY),
    configuration: {
      message_template: "שלום",
      url: "https://hooks.test/legacy",
    },
    conditions: p.pick([null, {}, { status: "new" }, { status: "won" }]),
  };
}
