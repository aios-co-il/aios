/**
 * Leads are written only for a caller with the webhook secret, into a real
 * tenant named in the URL, under an agency that tenant can use.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { leadPipelineStagesForTenant } from "../_shared/testing/lead-pipeline-stage-rows.ts";

const SUPABASE_URL = "http://supabase.test";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

/** Posts one lead with this query string; the status and the lead inserts. */
async function post(query: string, secret: string | null = "s3cret") {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenants: [{ id: OTHER }, { id: TENANT }],
      agencies: [
        { id: "own", tenant_id: TENANT, status: "active", is_default: true },
        { id: "foreign", tenant_id: OTHER, status: "active" },
      ],
      agency_tenant_access: [],
      lead_pipeline_stages: leadPipelineStagesForTenant(TENANT),
    },
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    META_LEADS_WEBHOOK_SECRET: secret,
  };
  const res = await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    return await handle(
      new Request(`${SUPABASE_URL}/functions/v1/webhook-meta-leads?${query}`, {
        method: "POST",
        body: JSON.stringify({ name: "Dana" }),
      }),
    );
  });
  await res.body?.cancel();
  const inserts = http.calls.filter(
    (c) => c.method === "POST" && c.url.pathname === "/rest/v1/leads",
  );
  return { status: res.status, inserts: inserts.length };
}

const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test({
  ...opts,
  name: "a post without the secret writes nothing",
  fn: async () => {
    assertEquals(await post(`tenant_id=${TENANT}`), {
      status: 401,
      inserts: 0,
    });
    assertEquals(await post(`tenant_id=${TENANT}&secret=wrong`), {
      status: 401,
      inserts: 0,
    });
    assertEquals(await post(`tenant_id=${TENANT}&secret=s3cret`, null), {
      status: 401,
      inserts: 0,
    });
  },
});

Deno.test({
  ...opts,
  name: "a post without a known tenant writes into no tenant",
  fn: async () => {
    assertEquals(await post("secret=s3cret"), { status: 400, inserts: 0 });
    assertEquals(await post("tenant_id=nobody&secret=s3cret"), {
      status: 404,
      inserts: 0,
    });
  },
});

Deno.test({
  ...opts,
  name: "an agency the tenant cannot use is refused",
  fn: async () => {
    assertEquals(
      await post(`tenant_id=${TENANT}&agency_id=foreign&secret=s3cret`),
      { status: 403, inserts: 0 },
    );
  },
});

Deno.test({
  ...opts,
  name: "a post with the secret, the tenant and its agency is written",
  fn: async () => {
    assertEquals(await post(`tenant_id=${TENANT}&secret=s3cret`), {
      status: 200,
      inserts: 1,
    });
    assertEquals(
      await post(`tenant_id=${TENANT}&agency_id=own&secret=s3cret`, "s3cret"),
      { status: 200, inserts: 1 },
    );
  },
});
