// Leads on a later page of Facebook's results are imported like first-page
// leads: name/phone/email fall back to common field names, and the
// lead_created automation gets the fb_ fields its templates read.
import { assertEquals } from "jsr:@std/assert@1";
import {
  recordNetwork,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";

const INTEGRATION = {
  id: "I1",
  tenant_id: "T1",
  api_key: "tok",
  shared_from_integration_id: null,
  last_sync_at: null,
  settings: {
    form_mappings: {
      F1: {
        form_id: "F1",
        form_name: "Form",
        agency_id: "AG1",
        field_mappings: {},
      },
    },
  },
};
const PAGE_2_LEAD = {
  id: "lg-2",
  field_data: [
    { name: "full_name", values: ["Dana Levi"] },
    { name: "phone_number", values: ["0541234567"] },
  ],
};

Deno.test({
  name: "a second-page lead gets the name/phone fallback and fb_ fields",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const handler = await stdServedHandler(() => import("./index.ts"));
    const network = recordNetwork([
      (call) =>
        call.url.includes("/F1/leads?after=")
          ? { data: [PAGE_2_LEAD] }
          : call.url.includes("graph.facebook.com/v19.0/F1/leads")
            ? {
                data: [],
                paging: {
                  next: "https://graph.facebook.com/v19.0/F1/leads?after=p1",
                },
              }
            : undefined,
      rest("GET", "tenant_integrations", [INTEGRATION]),
      rest("GET", "lead_pipeline_stages", [
        { stage_key: "new", label: "New", is_active: true, sort_order: 0 },
      ]),
      rest("POST", "leads", (call) => [{ id: "L1", ...(call.body as object) }]),
      (call) =>
        call.url.includes("trigger-automation") ? { success: true } : undefined,
    ]);
    const log = console.log;
    console.log = () => {};
    try {
      const response = await handler(
        new Request("http://fn.test/cron-sync-facebook-leads", {
          method: "POST",
          headers: { Authorization: "Bearer service-key" },
        }),
      );
      assertEquals(response.status, 200);
      const insert = network.calls.find(
        (c) => c.method === "POST" && c.url.includes("/rest/v1/leads"),
      )?.body as Record<string, unknown>;
      assertEquals(insert.contact_name, "Dana Levi");
      assertEquals(insert.phone, "0541234567");
      assertEquals(insert.company_name, "Dana Levi");
      const trigger = network.calls.find((c) =>
        c.url.includes("trigger-automation"),
      )?.body as { data: Record<string, unknown> };
      assertEquals(trigger.data.fb_full_name, "Dana Levi");
    } finally {
      console.log = log;
      network.restore();
    }
  },
});
