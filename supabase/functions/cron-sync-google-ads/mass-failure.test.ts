import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { alertMassSyncFailure } from "./mass-failure.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const NOW = "2026-12-13T05:13:00Z";

/** A Google Ads table attempted at `at` with this outcome. */
function table(tenant: string, status: string, at = "2026-12-13T05:10:30Z") {
  return {
    tenant_id: tenant,
    integration_type: "google_ads",
    campaign_active: true,
    last_sync_attempt_at: at,
    last_sync_outcome: {
      status,
      ...(status === "ok" ? {} : { error: "needs_reauth" }),
    },
  };
}

/** The notify RPC calls and alert-log inserts of one check. */
async function check(
  crmTables: Array<Record<string, unknown>>,
  alertsLog: Array<Record<string, unknown>> = [],
) {
  const notified: Array<Record<string, unknown>> = [];
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: { crm_tables: crmTables, integration_alerts_log: alertsLog },
    rpc: {
      claude_notify_david: (args) => {
        notified.push(args);
        return { queued: true };
      },
    },
  });
  const time = new FakeTime(new Date(NOW));
  try {
    await alertMassSyncFailure({
      supabase: createClient(SUPABASE_URL, "service-key", {
        global: { fetch: http.fetch },
      }),
      supabaseUrl: SUPABASE_URL,
      serviceKey: "service-key",
    });
  } finally {
    time.restore();
  }
  const logged = http.calls
    .filter(
      (call) =>
        call.method === "POST" &&
        call.url.pathname.endsWith("/integration_alerts_log"),
    )
    .map((call) => call.body);
  return { notified, logged };
}

Deno.test({
  name: "alertMassSyncFailure",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("most tables of a tenant failed: one WhatsApp", async () => {
      const { notified, logged } = await check([
        table("mc", "failed"),
        table("mc", "failed"),
        table("mc", "failed"),
        table("mc", "ok"),
        table("dmm", "ok"),
        table("dmm", "ok"),
        table("dmm", "ok"),
        table("dmm", "failed"),
      ]);
      assertEquals(
        notified.map((args) => args.p_tenant),
        ["mc"],
      );
      assertEquals(logged, [
        {
          tenant_id: "mc",
          provider: "google_ads",
          alert_type: "mass_sync_failure",
          reason: "3/4: needs_reauth",
        },
      ]);
    });

    await t.step("an alert within 12 hours holds the next", async () => {
      const failing = [1, 2, 3, 4].map(() => table("mc", "failed"));
      const { notified } = await check(failing, [
        {
          tenant_id: "mc",
          provider: "google_ads",
          alert_type: "mass_sync_failure",
          fired_at: "2026-12-13T02:10:00Z",
        },
      ]);
      assertEquals(notified, []);
    });

    await t.step("few tables or an older run never alert", async () => {
      const { notified } = await check([
        table("one", "failed"),
        table("one", "failed"),
        table("old", "failed", "2026-12-13T04:10:00Z"),
        table("old", "failed", "2026-12-13T04:10:00Z"),
        table("old", "failed", "2026-12-13T04:10:00Z"),
        table("old", "failed", "2026-12-13T04:10:00Z"),
      ]);
      assertEquals(notified, []);
    });
  },
});
