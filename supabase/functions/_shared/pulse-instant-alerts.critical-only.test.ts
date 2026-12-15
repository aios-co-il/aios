/**
 * Critical-only instant alerts (the default): a run WhatsApps an org's lost
 * connection and the platform's own stops, and keeps campaign exceptions,
 * stale syncs, missing tables, CPL spikes, off reports and missing contact
 * on the dashboard.
 */
import {
  assertEquals,
  assertStrictEquals,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import {
  DEFAULT_PULSE_ALERT_RULES,
  type PulseSnapshotAlertInput,
} from "./pulse-instant-alerts.ts";
import { adsDisconnect } from "./pulse/disconnect-fixtures.ts";
import { fakeSupabase, run, WEDNESDAY } from "./pulse/fake-alert-log.ts";

/** Every non-critical finding at once, as on 7.12 (exception + stale sync). */
const NOISY: PulseSnapshotAlertInput = {
  client_id: "c1",
  client_name: "Premium",
  status: "no_data",
  flags: ["סנכרון ישן או חסר: Google", "אין טבלת קמפיין מחוברת"],
  last_client_call_at: null,
  cpl_change_pct: 80,
  campaign_breakdown: [
    {
      campaign_key: "meta:1",
      campaign_name: "Leads",
      status_reason: "CPL מעל היעד",
      alert_eligible: true,
      target_kind: "cpl",
      target_value: 50,
      efficiency_3d: 90,
    },
  ],
  off_report_spend: [
    {
      table_id: "t-off",
      table_name: "Off",
      spend_3d: 500,
      window_start: "2026-10-25",
      window_end: "2026-10-27",
    },
  ],
};

const DISAPPROVED = {
  clientId: "c1",
  clientName: "Premium",
  alertType: "ad_disapproved",
  label: "מודעה נדחתה",
};

Deno.test("critical-only instant alerts", async (t) => {
  await t.step("non-critical findings send nothing by default", async () => {
    const supabase = fakeSupabase();
    const { result, sends } = await run(supabase, WEDNESDAY, [NOISY], {
      rules: DEFAULT_PULSE_ALERT_RULES,
    });
    assertStrictEquals(result.candidates, 0);
    assertStrictEquals(sends.length, 0);
    assertEquals(supabase.log, []);
  });

  await t.step(
    "a platform stop is sent without the stale-sync noise",
    async () => {
      const { sends } = await run(fakeSupabase(), WEDNESDAY, [NOISY], {
        rules: DEFAULT_PULSE_ALERT_RULES,
        criticalIssues: [DISAPPROVED],
      });
      assertStrictEquals(sends.length, 1);
      assertStringIncludes(sends[0].message, "Premium — מודעה לא מאושרת");
      assertStrictEquals(sends[0].message.includes("סנכרון ישן"), false);
      assertStrictEquals(sends[0].message.includes("חריגות קמפיין"), false);
    },
  );

  await t.step("an org's lost connection is sent", async () => {
    const { sends } = await run(fakeSupabase(), WEDNESDAY, [NOISY], {
      rules: DEFAULT_PULSE_ALERT_RULES,
      disconnects: [adsDisconnect({ disconnected_at: "2026-10-28T04:30:00Z" })],
    });
    assertStrictEquals(sends.length, 1);
    assertStringIncludes(sends[0].message, "🔌 Google Ads");
  });

  await t.step("turning critical-only off sends every finding", async () => {
    const { result } = await run(fakeSupabase(), WEDNESDAY, [NOISY], {
      rules: { ...DEFAULT_PULSE_ALERT_RULES, instant_wa_critical_only: false },
    });
    assertStrictEquals(result.candidates > 1, true);
  });
});
