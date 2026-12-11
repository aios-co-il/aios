import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { resolveManagerSettings } from "../../../_shared/manager-round/settings.ts";
import { RoundBudget } from "../../budget.ts";
import { type Call, recordingClient } from "../../tests/recording-client.ts";
import type { CollectorContext } from "../types.ts";
import { pulseCollector } from "./collector.ts";

const T = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-12-11T10:00:00Z");
const EXCEPTION = {
  campaign_key: "meta:id:123",
  campaign_name: "לידים",
  goal: "leads",
  status_reason: "חריגה מתמשכת מהיעד המאושר (CPL 30)",
  alert_eligible: true,
  target_kind: "cpl",
  target_value: 30,
  efficiency_3d: 52,
  efficiency_7d: 48,
  spend_3d: 400,
  outcomes_3d: 8,
};
const NO_RESULTS = {
  ...EXCEPTION,
  campaign_key: "meta:id:456",
  campaign_name: "המרות",
  status_reason: "קיימת הוצאה ללא תוצאות ב־3 הימים המלאים האחרונים",
  efficiency_3d: null,
  outcomes_3d: 0,
};
const HEALTHY = {
  ...EXCEPTION,
  campaign_key: "meta:id:789",
  alert_eligible: false,
};

/** Snapshots newest first (c1 twice: only the newest counts), then client names. */
function respond(call: Call): unknown {
  if (call.path === "campaign_pulse_snapshots") {
    return [
      {
        client_id: "c1",
        agency_id: "a1",
        calculated_at: "2026-12-11T07:00:00Z",
        campaign_breakdown: [EXCEPTION, NO_RESULTS, HEALTHY],
      },
      {
        client_id: "c1",
        agency_id: "a1",
        calculated_at: "2026-12-10T07:00:00Z",
        campaign_breakdown: [{ ...EXCEPTION, campaign_key: "meta:id:old" }],
      },
    ];
  }
  return [{ id: "c1", name: "בילבי" }];
}

/** A context over `db` with these manager kinds stored. */
function context(
  db: CollectorContext["db"],
  kinds: Record<string, unknown> = {},
): CollectorContext {
  return {
    tenantId: T,
    settings: resolveManagerSettings({ manager: { mode: "team", kinds } }),
    loadRules: () => Promise.resolve(null),
    now: NOW,
    since: NOW,
    watermark: null,
    budget: RoundBudget.create(60_000, 10),
    clientIds: null,
    db,
    fixtures: null,
    dryRun: false,
  };
}

Deno.test(
  "nothing is read or raised until an owner turns a pulse kind on",
  async () => {
    const { db, calls } = recordingClient(respond);
    const result = await pulseCollector.collect(context(db));
    assertEquals(result.candidates, []);
    assertEquals(result.coverage.kinds, []);
    assertEquals(calls.length, 0);
  },
);

Deno.test(
  "the latest snapshot's eligible exceptions become findings by kind",
  async () => {
    const { db, calls } = recordingClient(respond);
    const result = await pulseCollector.collect(
      context(db, {
        kpi_exception: { enabled: true, mode: "team" },
        no_results_spend: { enabled: true },
      }),
    );
    assertEquals(calls[0].query.get("tenant_id"), `eq.${T}`);
    assertEquals(calls[1].query.get("tenant_id"), `eq.${T}`);
    assertEquals(
      result.candidates.map((c) => [c.kind, c.client_id, c.agency_id]),
      [
        ["kpi_exception", "c1", "a1"],
        ["no_results_spend", "c1", "a1"],
      ],
    );
    const [offTarget] = result.candidates;
    assertStringIncludes(offTarget.summary_he, "בילבי");
    assertStringIncludes(offTarget.fingerprint, "client:c1:meta:id:123");
    assertEquals(offTarget.source_event_at, "2026-12-11T07:00:00Z");
  },
);

Deno.test("only the kinds turned on are raised and cleared", async () => {
  const { db } = recordingClient(respond);
  const result = await pulseCollector.collect(
    context(db, { no_results_spend: { enabled: true } }),
  );
  assertEquals(
    result.candidates.map((c) => c.kind),
    ["no_results_spend"],
  );
  assertEquals(result.coverage.kinds, ["no_results_spend"]);
});
