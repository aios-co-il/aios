import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./sync.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";
const DONE = {
  scheduled_history_from: "2026-07-01",
  scheduled_synced_through: "2026-11-25",
  scheduled_lookback_on: "2026-11-25",
};

/** One direct-API table: `settings` over a finished catch-up. */
function direct(id: string, tenant: string, settings: object = DONE) {
  return {
    id,
    tenant_id: tenant,
    name: `Direct ${id}`,
    integration_type: "google_ads",
    integration_settings: { data_source: "direct_api", ...settings },
  };
}

/** One Make-synced table. */
function make(id: string, tenant: string, settings: object) {
  return {
    id,
    tenant_id: tenant,
    name: `Make ${id}`,
    integration_type: "google_ads",
    integration_settings: { data_source: "make_api", ...settings },
  };
}

const tables = {
  crm_tables: [
    direct("d1", "t-1", {
      ...DONE,
      history_backfill: { start: "2026-01-01", end: "2026-01-31" },
    }),
    direct("d2", "t-1", {}),
    direct("d3-rl", "t-1"),
    direct("d4-bad", "t-2"),
    direct("d5", "t-2"),
    make("m1", "t-1", {
      make_scenario_id: 42.7,
      customer_id: "123-456-7890",
      make_connection_id: "99",
      campaign_type: "sales",
    }),
    make("m2", "t-1", {}),
    make("m3", "t-2", { make_scenario_id: 7 }),
  ],
  tenant_integrations: [
    {
      tenant_id: "t-1",
      integration_type: "make_api",
      settings: { api_token: "make-token", region: "us1" },
    },
  ],
  crm_records: [
    { cost: "0", date: "2026-11-24" },
    { cost: "12", date: "2026-11-18" },
    { cost: "3", date: "2026-11-01" },
  ].map((d) => ({
    table_id: "d1",
    tenant_id: "t-1",
    created_at: "2026-11-20T00:00:00Z",
    data: { ...d, campaign_id: "c1", campaign_name: "Search One" },
  })),
  ai_agents: [{ id: "agent-1", tenant_id: "t-1", active: true }],
  agent_tasks: [],
};

/** A blueprint with a Google Ads report module and the HTTP module after it. */
const blueprint = {
  response: {
    blueprint: {
      code: "x",
      flow: [
        {
          id: 5,
          module: "google-ads:runCampaignReport",
          mapper: { dateRangeType: "CUSTOM", customerId: "old", metrics: [] },
        },
        { id: 6, module: "http:ActionSendData", mapper: { data: "old" } },
      ],
    },
  },
};

/** Every request one call makes, in order, with its answer. */
async function cronCalls(body: Record<string, unknown>, makeRuns = [200]) {
  const runs = [...makeRuns];
  const synced = new Map<string, number>();
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
    rpc: { kick_internal_function: () => null },
    other: (url) => {
      if (url.pathname.endsWith("/blueprint")) {
        return Response.json(structuredClone(blueprint));
      }
      if (url.pathname.endsWith("/run")) {
        const status = runs.shift() ?? 200;
        return Response.json({ ok: status === 200 }, { status });
      }
      return Response.json({});
    },
  });
  /** sync-google-ads-data: d3-rl is rate-limited once, d4-bad fails. */
  async function fetch(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    if (!request.url.endsWith("/sync-google-ads-data")) {
      return await http.fetch(request);
    }
    const text = await request.clone().text();
    await http.fetch(request);
    const tableId = String(JSON.parse(text).table_id);
    const seen = (synced.get(tableId) ?? 0) + 1;
    synced.set(tableId, seen);
    if (tableId === "d3-rl" && seen === 1) {
      return new Response("Rate limit exceeded", { status: 429 });
    }
    if (tableId === "d4-bad") {
      return new Response("boom", { status: 500 });
    }
    return Response.json({ ok: true });
  }
  const time = new FakeTime(new Date("2026-11-25T12:00:00Z"));
  try {
    const res = await withRuntime(
      {
        env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" },
        fetch,
      },
      async () => {
        const handle = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );
        const pending = handle(
          new Request(SUPABASE_URL, {
            method: "POST",
            body: JSON.stringify(body),
          }),
        );
        let settled = false;
        pending.finally(() => (settled = true));
        while (!settled) {
          await time.tickAsync(1000);
        }
        return await pending;
      },
    );
    const calls = http.calls.map((call) => ({
      method: call.method,
      url: `${call.url.hostname}${call.url.pathname}${call.url.search}`,
      body: call.body,
    }));
    return { status: res.status, body: await res.json(), calls };
  } finally {
    time.restore();
  }
}

Deno.test({
  name: "cron-sync-google-ads sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const result = {
      firstBatch: await cronCalls({}),
      lastBatch: await cronCalls({ batch_offset: 3 }),
      operational: await cronCalls({ operational_only: true }),
      operationalLast: await cronCalls({
        operational_only: true,
        batch_offset: 3,
      }),
      makeBackfill: await cronCalls(
        { backfill_from: "2026-11-01", backfill_to: "2026-11-02" },
        [500, 200],
      ),
      selectedTables: await cronCalls({ table_ids: ["m1", "d5"] }, [500]),
      noTables: await cronCalls({ table_ids: ["missing"] }),
    };

    if (Deno.env.get("UPDATE_FIXTURE")) {
      await Deno.writeTextFile(
        new URL("./sync.test-fixture.json", import.meta.url),
        JSON.stringify(result, null, 2) + "\n",
      );
    }

    assertEquals(result, expected);
  },
});
