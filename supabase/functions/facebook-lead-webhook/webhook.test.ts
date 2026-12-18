import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { leadPipelineStagesForTenant } from "../_shared/testing/lead-pipeline-stage-rows.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./webhook.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";
const APP_SECRET = "app-secret";

const FIELD_DATA = [
  { name: "full_name", values: ["Dana Levi"] },
  { name: "phone_number", values: ["050-123-4567"] },
  { name: "email", values: ["Dana@Example.com"] },
  { name: "עיר מגורים", values: ["תל אביב"] },
];

const tables = {
  tenant_integrations: [
    {
      id: "int-1",
      tenant_id: "tenant-1",
      integration_type: "facebook_lead_ads",
      is_active: true,
      api_key: "page-token",
      shared_from_integration_id: null,
      settings: {
        page_subscriptions: { "page-1": true },
        form_mappings: {
          "form-new": {
            agency_id: "agency-1",
            tag_id: "tag-1",
            sales_person_ids: ["sp-1", "sp-2"],
          },
          "form-repeat": { agency_id: "agency-1", tag_id: "tag-1" },
          "form-notify": { create_crm_lead: false },
        },
      },
    },
  ],
  leads: [
    {
      id: "lead-old",
      tenant_id: "tenant-1",
      phone: "+972 50 123 4567",
      email: null,
      contact_name: null,
      status: "lost",
      notes: "older lead",
      archived_at: null,
    },
  ],
  automation_flow_steps: [
    {
      id: "step-1",
      automation_id: "auto-1",
      tenant_id: "tenant-2",
      step_type: "trigger",
      action_type: "facebook_lead",
      "configuration->>facebook_form_id": "form-flow",
      configuration: {
        facebook_form_id: "form-flow",
        facebook_integration_id: "int-1",
        agency_id: "agency-2",
      },
    },
    {
      id: "step-2",
      automation_id: "auto-2",
      tenant_id: "tenant-3",
      step_type: "trigger",
      action_type: "facebook_lead",
      "configuration->>facebook_form_id": "form-flow",
      configuration: {
        facebook_form_id: "form-flow",
        facebook_integration_id: "int-1",
      },
    },
    {
      id: "step-3",
      automation_id: "auto-2",
      tenant_id: "tenant-3",
      step_type: "action",
      action_type: "create_lead",
      configuration: {},
    },
  ],
  automations: [
    { id: "auto-1", active: true },
    { id: "auto-2", active: true },
  ],
  agencies: [],
  agency_tenant_access: [],
  clients: [],
  client_contacts: [],
  chat_contact_tags: [],
  lead_notification_events: [],
  lead_pipeline_stages: leadPipelineStagesForTenant("tenant-1"),
};

/** The Graph API and trigger-automation as the webhook meets them. */
function outside(url: URL): Response {
  if (url.hostname === "graph.facebook.com") {
    // lg-0 is a new person; every other lead repeats lead-old's phone.
    const fieldData = url.pathname.endsWith("/lg-0")
      ? FIELD_DATA.map((f) =>
          f.name === "phone_number" ? { ...f, values: ["052-999-8888"] } : f,
        )
      : FIELD_DATA;
    return Response.json({ id: url.pathname, field_data: fieldData });
  }
  return Response.json({ error: "unexpected" }, { status: 404 });
}

/** A leadgen notification for each form, signed with the app secret. */
async function signedLeadgen(forms: Array<string>): Promise<Request> {
  const body = JSON.stringify({
    object: "page",
    entry: [
      {
        changes: forms.map((form, i) => ({
          field: "leadgen",
          value: { leadgen_id: `lg-${i}`, form_id: form, page_id: "page-1" },
        })),
      },
    ],
  });
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(APP_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );
  const hex = Array.from(new Uint8Array(mac), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return new Request(SUPABASE_URL, {
    method: "POST",
    headers: { "x-hub-signature-256": `sha256=${hex}` },
    body,
  });
}

/** Every request one call of the webhook makes, in order. */
async function runWebhook(req: Request) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
    other: outside,
  });
  const calls: Array<{ method: string; url: string; body: unknown }> = [];

  /** The fake network: trigger-automation, then Supabase and the Graph API. */
  async function network(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.clone().text();
    calls.push({
      method: request.method,
      url: `${url.hostname}${url.pathname}${url.search}`,
      body: text ? JSON.parse(text) : null,
    });
    if (url.pathname === "/functions/v1/trigger-automation") {
      return Response.json({ results: [{ success: true }] });
    }
    return await http.fetch(request);
  }

  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        META_APP_SECRET: APP_SECRET,
        FACEBOOK_APP_SECRET: null,
        META_WEBHOOK_VERIFY_TOKEN: "verify-me",
      },
      fetch: network,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(req);
    },
  );
  return { status: res.status, body: await res.text(), calls };
}

Deno.test({
  name: "facebook-lead-webhook sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-06-15T10:00:00Z"));
    // The fake names inserted rows with randomUUID; number them instead.
    const randomUUID = crypto.randomUUID;
    let uuids = 0;
    Reflect.set(crypto, "randomUUID", () => {
      uuids += 1;
      return `00000000-0000-4000-8000-${String(uuids).padStart(12, "0")}`;
    });
    try {
      const result = {
        verify: await runWebhook(
          new Request(
            `${SUPABASE_URL}?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42`,
          ),
        ),
        wrongToken: await runWebhook(
          new Request(
            `${SUPABASE_URL}?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42`,
          ),
        ),
        badSignature: await runWebhook(
          new Request(SUPABASE_URL, {
            method: "POST",
            headers: { "x-hub-signature-256": "sha256=00" },
            body: "{}",
          }),
        ),
        leads: await runWebhook(
          await signedLeadgen([
            "form-new",
            "form-repeat",
            "form-notify",
            "form-flow",
            "form-unknown",
          ]),
        ),
        put: await runWebhook(new Request(SUPABASE_URL, { method: "PUT" })),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./webhook.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      Reflect.set(crypto, "randomUUID", randomUUID);
      time.restore();
    }
  },
});
