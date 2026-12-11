import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./sync.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";

const FRESH = { refresh_token: "refresh", expires_at: "2027-01-01T00:00:00Z" };

/** ga-1 points at int-1, which cannot read the property; int-2 can. */
const tables = {
  crm_tables: [
    {
      id: "ga-1",
      tenant_id: "tenant-1",
      agency_id: "agency-1",
      integration_type: "google_analytics",
      integration_settings: { integrationId: "int-1", propertyId: "123" },
    },
  ],
  tenant_integrations: [
    {
      id: "int-1",
      tenant_id: "tenant-1",
      integration_type: "google_analytics",
      is_active: true,
      updated_at: "2026-06-02T00:00:00Z",
      api_key: "token-1",
      settings: FRESH,
    },
    {
      id: "int-2",
      tenant_id: "tenant-1",
      integration_type: "google_analytics",
      is_active: true,
      updated_at: "2026-06-01T00:00:00Z",
      api_key: "token-2",
      settings: {
        ...FRESH,
        google_email: "other@example.com",
        available_properties: ["properties/123"],
      },
    },
  ],
};

/** What GA answers token-1, the stored connection's token. */
type StoredAnswer = "PERMISSION_DENIED" | "RESOURCE_EXHAUSTED";

/** One GA row per report, its values numbered by position. */
function gaReport(
  body: unknown,
  token: string,
  stored: StoredAnswer,
): Response {
  const report = body as {
    dimensions?: Array<{ name: string }>;
    metrics: Array<{ name: string }>;
  };
  if (token === "token-1") {
    return Response.json({ error: { message: stored } });
  }
  const dims = (report.dimensions ?? []).map((d) => d.name);
  const sample: Record<string, string> = {
    date: "20260601",
    yearMonth: "202605",
    sessionSourceMedium: "google / organic",
    sessionDefaultChannelGroup: "Organic Search",
    pagePath: "/home",
    eventName: "phone_click",
  };
  return Response.json({
    rows: [
      {
        dimensionValues: dims.map((d) => ({ value: sample[d] })),
        metricValues: report.metrics.map((_, i) => ({ value: `${i + 1}.5` })),
      },
    ],
  });
}

/** Every request one sync of ga-1 makes, in order. */
async function syncCalls(stored: StoredAnswer) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    rpc: { google_integration_tokens: () => [] },
    tables,
    other: (url, body) =>
      url.hostname === "analyticsdata.googleapis.com"
        ? gaReport(body, lastToken, stored)
        : Response.json({ error: "unexpected" }, { status: 404 }),
  });
  let lastToken = "";
  const gaTokens: Array<string> = [];
  /** The fake fetch, noting the token each Google request carries. */
  function recordingFetch(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const auth = new Headers(init?.headers).get("authorization") ?? "";
    lastToken = auth.replace("Bearer ", "");
    if (String(input).includes("googleapis.com")) {
      gaTokens.push(lastToken);
    }
    return http.fetch(input, init);
  }
  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        GOOGLE_CLIENT_ID: "client",
        GOOGLE_CLIENT_SECRET: "secret",
      },
      fetch: recordingFetch,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(
        new Request(SUPABASE_URL, {
          method: "POST",
          body: JSON.stringify({ tableId: "ga-1" }),
        }),
      );
    },
  );
  const calls = http.calls.map((call) => ({
    method: call.method,
    url: `${call.url.hostname}${call.url.pathname}${call.url.search}`,
    body: call.body,
  }));
  return { status: res.status, body: await res.json(), calls, gaTokens };
}

Deno.test({
  name: "sync-google-analytics-data sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-06-15T10:00:00Z"));
    try {
      const result = {
        repointed: await syncCalls("PERMISSION_DENIED"),
        quotaOnStored: await syncCalls("RESOURCE_EXHAUSTED"),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./sync.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      time.restore();
    }
  },
});
