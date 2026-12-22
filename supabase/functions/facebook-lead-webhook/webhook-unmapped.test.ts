import { assertEquals } from "jsr:@std/assert@1";

import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";

/** An unsigned leadgen delivery for a form no integration maps. */
function unmappedLeadgen(): Request {
  return new Request(SUPABASE_URL, {
    method: "POST",
    body: JSON.stringify({
      object: "page",
      entry: [
        {
          changes: [
            {
              field: "leadgen",
              value: { leadgen_id: "lg-9", form_id: "form-x", page_id: "p-1" },
            },
          ],
        },
      ],
    }),
  });
}

/**
 * Tenants of the lead_notification_events rows one unmapped delivery
 * writes, with tenant_integrations answering `integrations` and the
 * automation_flow_steps lookups answering 500 when `flowLookupFails`.
 */
async function unmappedTenants(
  integrations: Array<Record<string, unknown>>,
  flowLookupFails = false,
): Promise<Array<string>> {
  const recorded: Array<string> = [];
  await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        META_APP_SECRET: null,
        FACEBOOK_APP_SECRET: null,
        META_WEBHOOK_VERIFY_TOKEN: "verify-me",
      },
      fetch: async (input: string | URL | Request, init?: RequestInit) => {
        const req = new Request(input, init);
        const path = new URL(req.url).pathname;
        if (path.endsWith("/lead_notification_events")) {
          for (const row of await req.json()) {
            recorded.push(row.tenant_id);
          }
          return new Response(null, { status: 201 });
        }
        if (path.endsWith("/automation_flow_steps") && flowLookupFails) {
          return Response.json({ message: "boom" }, { status: 500 });
        }
        if (path.endsWith("/tenant_integrations") && req.method === "GET") {
          return Response.json(integrations);
        }
        return Response.json([]);
      },
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const { warn, error } = console;
      console.warn = () => {};
      console.error = () => {};
      try {
        await (await handle(unmappedLeadgen())).text();
      } finally {
        console.warn = warn;
        console.error = error;
      }
    },
  );
  return recorded;
}

function integration(tenantId: string, settings: Record<string, unknown>) {
  return { id: `int-${tenantId}`, tenant_id: tenantId, settings };
}

Deno.test({
  name: "facebook-lead-webhook skips tenants that unsubscribed the page",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const tenants = await unmappedTenants([
      integration("t-off", {
        page_subscriptions: { "p-1": { status: "unsubscribed" } },
      }),
      integration("t-on", {
        page_subscriptions: { "p-1": { status: "subscribed" } },
      }),
    ]);
    assertEquals(tenants, ["t-on"]);
  },
});

Deno.test({
  name: "facebook-lead-webhook records the tenant whose settings.page_id is the page",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const tenants = await unmappedTenants([
      integration("t-page", { page_id: "p-1" }),
      integration("t-other", { page_id: "p-2" }),
    ]);
    assertEquals(tenants, ["t-page"]);
  },
});

Deno.test({
  name: "facebook-lead-webhook records nothing when the flow lookup fails",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const tenants = await unmappedTenants(
      [integration("t-on", { page_subscriptions: { "p-1": true } })],
      true,
    );
    assertEquals(tenants, []);
  },
});
