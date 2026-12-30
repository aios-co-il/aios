import { assertEquals } from "jsr:@std/assert@1";
import {
  fakeSupabase,
  healthy,
  NO_CONTACT_OFF,
} from "../../_shared/pulse/fake-alert-log.ts";
import { runInstantAlerts } from "./org-report.ts";

const STAFF = [
  { user_id: "u-watcher", name: "Watcher", phone: "972500000011" },
  { user_id: "u-other", name: "Other", phone: "972500000012" },
];

/** The phones alerted that client c1's ad account was disabled. */
async function alertedPhones(watchedAgency: string) {
  const tables = fakeSupabase();
  await tables.from("ad_account_watch_scopes").insert({
    tenant_id: "t2",
    agency_id: watchedAgency,
    recipient_user_id: "u-watcher",
    enabled: true,
  });
  const phones: Array<unknown> = [];
  const supabase = {
    from: tables.from,
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "claude_notify_david") {
        phones.push(args.p_chat_id);
        return { data: { queued: true }, error: null };
      }
      return {
        data: name === "claim_instant_pulse_alerts_run" ? true : null,
        error: null,
      };
    },
  };
  await runInstantAlerts({
    supabase,
    tenantId: "t1",
    setting: {
      campaign_pulse_enabled: true,
      pulse_alert_rules: { ...NO_CONTACT_OFF, instant_wa_critical_only: true },
    },
    body: {},
    org: {
      tenantRow: { slug: "org", name: "Org" },
      tenantSlug: "org",
      report: {
        recipients: STAFF.map((row) => ({ ...row, source: "configured" })),
        skipped: [],
        listUnreachable: false,
        error: null,
      },
      queueToPhone: async () => true,
    },
    // The client belongs to t2, which shares agency a1 with t1.
    campaignClients: [{ id: "c1", tenant_id: "t2", agency_id: "a1" }],
    snapshots: [{ ...healthy(), agency_id: "a1" }],
    offReportSpendByClient: new Map(),
    criticalIssues: [{ clientId: "c1", alertType: "account_disabled" }],
  });
  return phones;
}

Deno.test("runInstantAlerts on a disabled ad account", async (t) => {
  await t.step(
    "the person ad-account-watch tells is left out, also for a shared agency's client",
    async () => {
      assertEquals(await alertedPhones("a1"), ["972500000012"]);
    },
  );

  await t.step("a watch on another agency changes nothing", async () => {
    assertEquals(await alertedPhones("a2"), ["972500000011", "972500000012"]);
  });
});
