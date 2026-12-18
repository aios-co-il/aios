// How the database and other functions answer a seeded cron-sync-facebook-leads
// run, for handler.characterization.test.ts. Every answer depends on the seed
// and the call itself (table, query, body), so a refactor that keeps the calls
// keeps the answers.
import {
  type Call,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { leadsPage, pick } from "./sync-leads.test-fixture.ts";
import type { Scenario } from "./sync-scenarios.test-fixture.ts";

const DUPLICATE = new Status(409, {
  code: "23505",
  message: "duplicate key value violates unique constraint",
  details: null,
  hint: null,
});
const BROKEN = new Status(500, {
  code: "XX000",
  message: "db down",
  details: null,
  hint: null,
});

function table(call: Call): string {
  return new URL(call.url).pathname.replace("/rest/v1/", "");
}

function graph(seed: number, call: Call): Response {
  const url = new URL(call.url);
  const formId = url.pathname.split("/")[2];
  const after = url.searchParams.get("after");
  const page = after ? Number(after.slice(1)) : 0;
  const { status, body } = leadsPage(seed, formId, page);
  return new Response(JSON.stringify(body), { status });
}

function automation(seed: number, call: Call): Response {
  const k = JSON.stringify(call.body);
  const v = pick(seed, `auto:${k}`, 5);
  if (v === 0) {
    return new Response("automation exploded", { status: 500 });
  }
  const results = v === 1 ? [] : [{ success: v !== 2 }];
  return Response.json({ success: true, results });
}

function readRows(s: Scenario, call: Call): unknown {
  const t = table(call);
  const k = `${t}:${call.url}`;
  const seed = s.seed;
  if (t === "tenant_integrations") {
    if (call.url.includes("integration_type=eq.facebook_lead_ads")) {
      return s.integrationsFail ? BROKEN : s.integrations;
    }
    const id = new URL(call.url).searchParams.get("id")?.slice(3) ?? "";
    return s.integrations
      .concat(s.extraIntegrations)
      .filter((row) => row.id === id);
  }
  if (t === "automation_flow_steps") {
    const automationId = new URL(call.url).searchParams.get("automation_id");
    if (!automationId) {
      return s.flowSteps;
    }
    return s.flowSteps.filter(
      (row) => `eq.${row.automation_id}` === automationId,
    );
  }
  if (t === "clients") {
    const v = pick(seed, k, 6);
    if (v === 0) {
      return [];
    }
    return [
      {
        id: "C1",
        name: v === 1 ? null : "Client One",
        contact_name: "Owner",
        phone: v === 2 ? null : "0501111111",
        email: v === 3 ? "" : "c@example.test",
        whatsapp_group_id: v === 4 ? "120@g.us" : null,
      },
    ];
  }
  if (t === "client_contacts") {
    return pick(seed, k, 2)
      ? [{ phone: "0502222222", email: "p@example.test" }]
      : [];
  }
  if (t === "lead_pipeline_stages") {
    return [{ stage_key: "new", label: "New", sort_order: 0 }];
  }
  // leads, deleted_facebook_leads, automations, flow_processed_leads,
  // lead_notification_events: a seeded hit or miss.
  const hit = pick(seed, k, 5) === 0;
  // Flow automations are mostly active; the other reads mostly miss.
  return hit !== (t === "automations") ? [{ id: `${t}-hit` }] : [];
}

function write(s: Scenario, call: Call): unknown {
  const t = table(call);
  const v = pick(s.seed, `${call.method}:${t}:${JSON.stringify(call.body)}`, 9);
  if (t === "lead_notification_events") {
    return v === 0 ? DUPLICATE : v === 1 ? BROKEN : [];
  }
  if (t === "leads") {
    if (v === 0) {
      return new Status(400, { code: "23502", message: "null value" });
    }
    return [{ id: `lead-${v}`, ...(call.body as object) }];
  }
  if (t === "chat_contact_tags" && v < 2) {
    return BROKEN;
  }
  return [];
}

export function worldRoutes(s: Scenario): Array<Route> {
  return [
    (call) =>
      call.url.startsWith("https://graph.facebook.com/")
        ? graph(s.seed, call)
        : undefined,
    (call) =>
      call.url.includes("/functions/v1/trigger-automation")
        ? automation(s.seed, call)
        : undefined,
    (call) => (call.method === "GET" ? readRows(s, call) : write(s, call)),
  ];
}
