// PostgREST rows of the trigger-automation handler characterization world.
// Answers depend on the call itself, never on call order.
import type { Call } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { type Scenario, TENANT } from "./handler-scenarios.test-fixture.ts";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** A stable 0..n-1 choice for this call in this scenario. */
export function choose(s: Scenario, call: Call, n: number): number {
  return (
    hash(`${s.seed}|${call.method}|${call.url}|${JSON.stringify(call.body)}`) %
    n
  );
}

const LEAD = {
  id: "lead-1",
  tenant_id: TENANT,
  phone: "0501234567",
  contact_name: "דנה",
  status: "new",
  status_id: "st-1",
  client_id: "client-1",
};
const CLIENT = {
  id: "client-1",
  tenant_id: TENANT,
  name: "אקמה",
  phone: "0529999999",
  whatsapp_group_id: "120@g.us",
};
const TASK = {
  id: "task-1",
  tenant_id: TENANT,
  title: "משימה",
  assigned_to: "user-2",
  priority: "high",
  status: "open",
};

function param(call: Call, key: string): string | undefined {
  const match = new URL(call.url).searchParams.get(key);
  return match?.replace(/^(eq|in)\./, "") ?? undefined;
}

export function restRows(s: Scenario, table: string, call: Call): unknown {
  switch (table) {
    case "automations": {
      const id = param(call, "id");
      return id ? s.automations.filter((a) => a.id === id) : s.automations;
    }
    case "automation_flow_steps": {
      const id = param(call, "automation_id");
      return s.steps.filter((step) => !id || step.automation_id === id);
    }
    case "lead_pipeline_stages":
      return [
        {
          tenant_id: TENANT,
          stage_key: "new",
          label: "New",
          is_active: true,
          sort_order: 0,
        },
      ];
    case "leads":
      return choose(s, call, 5) ? [LEAD] : [];
    case "clients":
      return [CLIENT];
    case "tasks":
      return [TASK];
    case "tenant_integrations":
      return [
        {
          id: "int-1",
          tenant_id: TENANT,
          user_id: "user-1",
          integration_type: param(call, "integration_type") ?? "green_api",
          is_active: true,
          api_key: "line-key",
          instance_id: "7700",
          settings: {
            idInstance: "7700",
            apiTokenInstance: "line-token",
            phone_number_id: "pn-1",
            access_token: "meta-token",
            bot_token: "tg-token",
          },
          config: { instance_id: "7700", api_token: "line-token" },
        },
      ];
    case "broadcast_email_domains":
      return [
        {
          domain: "mail.acme.co.il",
          default_local: "news",
          from_name: "אקמה",
          is_default: true,
        },
      ];
    case "profiles":
      return [
        {
          id: "user-2",
          full_name: "רון",
          phone: "0507777777",
          email: "r@x.test",
        },
      ];
    default:
      return choose(s, call, 4)
        ? [{ id: `${table}-1`, tenant_id: TENANT }]
        : [];
  }
}
