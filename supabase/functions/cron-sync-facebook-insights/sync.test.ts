import {
  assertEquals,
  assertObjectMatch,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./sync.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "tenant-1";

/** One insights table on act_1, last seen active, and its connection. */
const tables = {
  crm_tables: [
    {
      id: "fb-1",
      tenant_id: TENANT,
      name: "Client One",
      integration_type: "facebook_insights",
      campaign_active: true,
      integration_settings: { ad_account_id: "1", account_status: "active" },
    },
    {
      id: "fb-2",
      tenant_id: "tenant-2",
      name: "No Connection",
      integration_type: "facebook_insights",
      campaign_active: true,
      integration_settings: { ad_account_id: "act_2" },
    },
  ],
  tenant_integrations: [
    {
      id: "int-1",
      tenant_id: TENANT,
      integration_type: "facebook",
      is_active: true,
      connection_visibility: "org",
      updated_at: "2026-11-01T00:00:00Z",
      api_key: "fb-token",
    },
  ],
  crm_fields: [{ table_id: "fb-1", key: "date" }],
  ai_agents: [{ id: "agent-1", tenant_id: TENANT, active: true }],
  agent_tasks: [
    {
      id: "task-old",
      tenant_id: TENANT,
      title: "❌ קמפיין נדחה ע״י פייסבוק: Old Rejected",
      created_at: "2026-11-24T00:00:00Z",
    },
  ],
  report_alerts: [
    {
      id: "ra-spend",
      table_id: "fb-1",
      tenant_id: TENANT,
      is_active: true,
      name: "Spend over 10",
      metric: "spend",
      operator: ">",
      threshold: 10,
      last_triggered_at: null,
    },
    {
      id: "ra-status",
      table_id: "fb-1",
      tenant_id: TENANT,
      is_active: true,
      name: "Blocked",
      metric: "effective_status",
      last_triggered_at: null,
    },
    {
      id: "ra-recent",
      table_id: "fb-1",
      tenant_id: TENANT,
      is_active: true,
      name: "Fired an hour ago",
      metric: "spend",
      operator: ">",
      threshold: 0,
      last_triggered_at: "2026-11-25T02:00:00Z",
    },
  ],
};

/** Campaigns on act_1: rejected, with issues, running, paused, old rejected. */
const campaigns = [
  ["c1", "Rejected", "DISAPPROVED", "ACTIVE"],
  ["c2", "Issues", "WITH_ISSUES", "ACTIVE"],
  ["c3", "Running", "ACTIVE", "ACTIVE"],
  ["c4", "Paused", "PAUSED", "PAUSED"],
  ["c5", "Old Rejected", "DISAPPROVED", "ACTIVE"],
].map(([id, name, effective_status, configured_status]) => ({
  id,
  name,
  effective_status,
  configured_status,
  objective: "OUTCOME_LEADS",
  updated_time: "2026-11-20T00:00:00+0000",
}));

/** Campaign-level insight rows: c3 spent the week before and stopped. */
const campaignRows = [
  { campaign_id: "c3", campaign_name: "Running", date_start: "2026-11-17" },
  { campaign_id: "c1", campaign_name: "Rejected", date_start: "2026-11-23" },
].map((row) => ({
  ...row,
  date_stop: row.date_start,
  spend: "50",
  impressions: "1000",
  clicks: "10",
  actions: [{ action_type: "lead", value: "2" }],
}));

/** What Meta answers, by path, for the account status `accountStatus`. */
function graph(url: URL, accountStatus: number): Response {
  const path = url.pathname.replace("/v21.0", "");
  if (path === "/act_1/campaigns") {
    return Response.json({ data: campaigns });
  }
  if (path === "/act_1") {
    return Response.json({
      account_status: accountStatus,
      // Meta sends a number: 1 is ADS_INTEGRITY_POLICY; unsettled has none (0).
      disable_reason: accountStatus === 2 ? 1 : 0,
    });
  }
  if (
    path === "/act_1/insights" &&
    url.searchParams.get("level") === "campaign"
  ) {
    return Response.json({ data: campaignRows });
  }
  if (path === "/c2") {
    return Response.json({ issues_info: [{ error_summary: "Bad creative" }] });
  }
  return Response.json({ data: [] });
}

/** Every request one cron call makes, in order, and its answer. */
async function cronCalls(
  body: Record<string, unknown>,
  opts: {
    accountStatus?: number;
    failing?: Record<string, string>;
    brokenGraph?: boolean;
  } = {},
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
    failing: opts.failing,
    rpc: { kick_internal_function: () => null },
    other: (url) =>
      url.hostname === "graph.facebook.com"
        ? opts.brokenGraph
          ? new Response("<html>bad gateway</html>", { status: 502 })
          : graph(url, opts.accountStatus ?? 1)
        : Response.json({ ok: true }),
  });
  const res = await withRuntime(
    {
      env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" },
      fetch: http.fetch,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(
        new Request(SUPABASE_URL, {
          method: "POST",
          headers: { Authorization: "Bearer service-key" },
          body: JSON.stringify(body),
        }),
      );
    },
  );
  const calls = http.calls.map((call) => ({
    method: call.method,
    url: `${call.url.hostname}${call.url.pathname}${call.url.search}`,
    body: call.body,
  }));
  return { status: res.status, body: await res.json(), calls };
}

Deno.test({
  name: "cron-sync-facebook-insights sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-11-25T03:00:00Z"));
    try {
      const result = {
        fullRun: await cronCalls({}),
        billingBlocked: await cronCalls(
          { table_ids: ["fb-1"] },
          {
            accountStatus: 3,
          },
        ),
        tablesFail: await cronCalls({}, { failing: { crm_tables: "down" } }),
        graphDown: await cronCalls(
          { table_ids: ["fb-1"] },
          {
            brokenGraph: true,
          },
        ),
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

Deno.test({
  name: "a disabled ad account fires and logs its alert with a readable reason",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const { calls } = await cronCalls(
      { table_ids: ["fb-1"] },
      { accountStatus: 2 },
    );
    function posted(path: string) {
      return calls.filter(
        ({ method, url }) => method === "POST" && url.endsWith(path),
      );
    }
    const reason = "הפרת מדיניות הפרסום של מטא";

    const task = posted("/agent_tasks").find(({ body }) =>
      JSON.stringify(body).includes("בעיית חיוב"),
    );
    assertStringIncludes(JSON.stringify(task?.body), `סיבה: ${reason}.`);
    const [trigger] = posted("/trigger-automation");
    assertObjectMatch(trigger, {
      body: { trigger_type: "ad_account_blocked", data: { reason } },
    });
    const [logged] = posted("/integration_alerts_log");
    assertObjectMatch(logged, {
      body: { tenant_id: TENANT, alert_type: "blocked", reason },
    });
    const patches = calls.filter(({ method }) => method === "PATCH");
    const saved = `"account_disable_reason":"${reason}"`;
    assertStringIncludes(JSON.stringify(patches), saved);
  },
});
