import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { manualPreviewRequest } from "../campaign-pulse-manual-trigger/preview-request.ts";
import { DEFAULT_PULSE_ALERT_RULES } from "../_shared/pulse-instant-alerts.ts";
import {
  ACME,
  fakeSupabase,
  OWNER_RECIPIENT,
  TEST_ORG,
  WEDNESDAY,
} from "../_shared/pulse/fake-alert-log.ts";
import { ALL_FINDINGS } from "../_shared/pulse/test-fixtures.ts";
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../_shared/pulse/manual-trigger-source.ts";
import {
  databaseRunLock,
  gatedInstantAlerts,
  type InstantAlertsRunLock,
  type InstantPulseAlertsGate,
  instantPulseAlertsGate,
} from "./instant-alerts-gate.ts";

type Setting = Parameters<typeof instantPulseAlertsGate>[0];
type Body = Parameters<typeof instantPulseAlertsGate>[1];
type SuppressedReason = Exclude<InstantPulseAlertsGate["reason"], null>;

const PULSE_ON = {
  campaign_pulse_enabled: true,
  pulse_alert_rules: ALL_FINDINGS,
};

/** claim_instant_pulse_alerts_run in memory: one holder per tenant. */
function memoryLock(): InstantAlertsRunLock {
  const held = new Set<string>();
  return {
    claim: async (tenantId) => !held.has(tenantId) && !!held.add(tenantId),
    release: async (tenantId) => void held.delete(tenantId),
  };
}

/** One gated run for ACME on WEDNESDAY, as campaign-pulse-snapshot calls it. */
async function gatedRun(
  setting: Setting,
  body: Body,
  supabase = fakeSupabase(),
  lock: InstantAlertsRunLock = memoryLock(),
  sends: Array<string> = [],
) {
  supabase.clock = WEDNESDAY.toISOString();
  const result = await gatedInstantAlerts(
    setting,
    body,
    {
      supabase,
      tenantId: "t1",
      orgName: TEST_ORG,
      reportRecipients: [OWNER_RECIPIENT],
      snapshots: [ACME],
      criticalIssues: [],
      rules: setting.pulse_alert_rules,
      queueWhatsApp: async (message) => (sends.push(message), true),
      now: WEDNESDAY,
    },
    lock,
  );
  return { result, sends };
}

Deno.test("instantPulseAlertsGate", async (t) => {
  await t.step(
    "instant alerts gate: preview, manual trigger and skip flag send nothing",
    async () => {
      assertEquals(instantPulseAlertsGate(PULSE_ON, {}), {
        run: true,
        reason: null,
      });
      assertEquals(
        instantPulseAlertsGate(PULSE_ON, {
          deliver: false,
          source: "post_facebook_sync",
        }),
        { run: true, reason: null },
      );
      const cases: Array<[Setting, Body, SuppressedReason]> = [
        [PULSE_ON, { preview_only: true }, "preview_only"],
        [
          PULSE_ON,
          {
            deliver: true,
            force_delivery: true,
            source: PULSE_MANUAL_TRIGGER_SOURCE,
          },
          "manual_trigger",
        ],
        [PULSE_ON, { skip_instant_alerts: true }, "skip_instant_alerts"],
        [{ ...PULSE_ON, campaign_pulse_enabled: false }, {}, "pulse_disabled"],
        [
          {
            ...PULSE_ON,
            pulse_alert_rules: {
              ...DEFAULT_PULSE_ALERT_RULES,
              instant_wa_enabled: false,
            },
          },
          {},
          "instant_wa_disabled",
        ],
        [{ ...PULSE_ON, pulse_alert_rules: null }, {}, "instant_wa_disabled"],
      ];
      for (const [setting, body, reason] of cases) {
        assertEquals(instantPulseAlertsGate(setting, body), {
          run: false,
          reason,
        });
        const { result, sends } = await gatedRun(setting, body);
        assertStrictEquals(sends.length, 0, reason);
        assertStrictEquals(result.suppressed, reason);
      }
    },
  );
});

Deno.test("gatedInstantAlerts", async (t) => {
  await t.step(
    "the manual trigger's digest preview sends no instant alerts; a sync refresh does",
    async () => {
      const preview = await gatedRun(PULSE_ON, manualPreviewRequest("t1"));
      assertStrictEquals(preview.sends.length, 0);
      assertStrictEquals(preview.result.suppressed, "skip_instant_alerts");

      const refresh = await gatedRun(PULSE_ON, {
        tenant_id: "t1",
        source: "post_facebook_sync",
      });
      // no_contact and connection_lost, in one run message
      assertStrictEquals(refresh.sends.length, 1);
      assertStrictEquals(refresh.result.sent, 2);
      assertStrictEquals(refresh.result.suppressed, undefined);
    },
  );
});

Deno.test("gatedInstantAlerts run lock", async (t) => {
  await t.step(
    "three refreshes at once send each alert once, not three times",
    async () => {
      const supabase = fakeSupabase();
      const lock = memoryLock();
      const sends: Array<string> = [];
      const body = { source: "google_ads_sync" };

      const runs = await Promise.all([
        gatedRun(PULSE_ON, body, supabase, lock, sends),
        gatedRun(PULSE_ON, body, supabase, lock, sends),
        gatedRun(PULSE_ON, body, supabase, lock, sends),
      ]);

      assertStrictEquals(sends.length, 1);
      assertEquals(
        runs.map((run) => run.result.suppressed ?? null),
        [null, "concurrent_run", "concurrent_run"],
      );
    },
  );

  await t.step("the next run after the release still dedupes", async () => {
    const supabase = fakeSupabase();
    const lock = memoryLock();
    const sends: Array<string> = [];

    await gatedRun(PULSE_ON, {}, supabase, lock, sends);
    const second = await gatedRun(PULSE_ON, {}, supabase, lock, sends);

    assertStrictEquals(sends.length, 1);
    assertStrictEquals(second.result.suppressed, undefined);
  });

  await t.step(
    "databaseRunLock: a failed claim sends unlocked; a held tenant does not",
    async () => {
      const failing = databaseRunLock({
        rpc: async () => ({ data: null, error: { message: "not found" } }),
      });
      const held = databaseRunLock({
        rpc: async () => ({ data: false, error: null }),
      });

      assertStrictEquals(await failing.claim("t1"), true);
      assertStrictEquals(await held.claim("t1"), false);
    },
  );
});
