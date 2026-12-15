import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  DEFAULT_PULSE_ALERT_RULES,
  evaluatePulseInstantAlerts,
  parsePulseAlertRules,
} from "./pulse-instant-alerts.ts";

/** The default rules with every finding on WhatsApp, not only the critical ones. */
const ALL_FINDINGS = {
  ...DEFAULT_PULSE_ALERT_RULES,
  instant_wa_critical_only: false,
};

Deno.test("parsePulseAlertRules applies defaults", () => {
  assertEquals(parsePulseAlertRules(null), DEFAULT_PULSE_ALERT_RULES);
  assertStrictEquals(
    parsePulseAlertRules({ cpl_spike_pct: 60 }).cpl_spike_pct,
    60,
  );
});

Deno.test("evaluatePulseInstantAlerts detects no contact and CPL spike", () => {
  const now = Date.parse("2026-09-15T07:00:00+03:00");
  const rows = evaluatePulseInstantAlerts(
    [
      {
        client_id: "c1",
        client_name: "Acme",
        status: "warning",
        cpl_change_pct: 55,
        flags: [],
        last_client_call_at: null,
      },
    ],
    [],
    ALL_FINDINGS,
    now,
  );
  assertStrictEquals(rows.length, 2);
  assert(rows.some((row) => row.rule_type === "no_contact"));
  assert(rows.some((row) => row.rule_type === "cpl_spike"));
});

Deno.test("evaluatePulseInstantAlerts respects disabled master switch", () => {
  const rows = evaluatePulseInstantAlerts(
    [{ client_id: "c1", client_name: "Acme", cpl_change_pct: 99, flags: [] }],
    [],
    { ...DEFAULT_PULSE_ALERT_RULES, instant_wa_enabled: false },
  );
  assertEquals(rows, []);
});

Deno.test(
  "campaign exception keeps target and last-change evidence; its line names client, campaign, reason and figures",
  () => {
    const rows = evaluatePulseInstantAlerts(
      [
        {
          client_id: "c1",
          client_name: "Acme",
          flags: [],
          campaign_breakdown: [
            {
              campaign_key: "meta:id:123",
              campaign_name: "Leads",
              goal: "leads",
              status_reason: "חריגה מתמשכת מהיעד המאושר",
              alert_eligible: true,
              target_kind: "cpl",
              target_value: 30,
              efficiency_3d: 52,
              efficiency_7d: 48,
              trend_3d_pct: 40,
              trend_7d_pct: 31,
              data_fresh_through: "2026-09-17",
              last_change_at: "2026-09-10T08:00:00Z",
            },
          ],
        },
      ],
      [],
      ALL_FINDINGS,
    );
    const exception = rows.find(
      (row) => row.rule_type === "campaign_exception",
    );
    assert(exception);
    assertStrictEquals(exception.campaign_key, "meta:id:123");
    assertStrictEquals(exception.evidence.target_value, 30);
    assertStrictEquals(
      exception.evidence.last_change_at,
      "2026-09-10T08:00:00Z",
    );
    assertStrictEquals(
      exception.line,
      "Acme — Leads — חריגה מתמשכת מהיעד המאושר — 3 ימים: 52 · 7 ימים: 48 · יעד: CPL 30",
    );
  },
);

Deno.test(
  "target-aware campaign rows suppress the legacy raw CPL-spike alert",
  () => {
    const rows = evaluatePulseInstantAlerts(
      [
        {
          client_id: "c1",
          client_name: "Acme",
          cpl_change_pct: 80,
          flags: [],
          campaign_breakdown: [
            {
              campaign_key: "meta:id:123",
              campaign_name: "Leads",
              goal: "leads",
              status_reason: "התוצאה בתוך היעד המאושר",
              alert_eligible: false,
            },
          ],
        },
      ],
      [],
      DEFAULT_PULSE_ALERT_RULES,
    );
    assertStrictEquals(
      rows.some((row) => row.rule_type === "cpl_spike"),
      false,
    );
    assertStrictEquals(
      rows.some((row) => row.rule_type === "campaign_exception"),
      false,
    );
  },
);
