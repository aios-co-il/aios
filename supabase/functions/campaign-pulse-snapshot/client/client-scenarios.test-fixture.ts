/* eslint-disable @typescript-eslint/no-explicit-any */
import { pulseClientWindows } from "../client-windows.ts";
import { recordsDb, seeded } from "./records-db.test-fixture.ts";

const TYPES = ["facebook_insights", "facebook_ecommerce", "google_ads"];
export const NOW = new Date("2026-12-10T09:00:00Z");

/** One client with its tables, records and run context. */
export function scenario(seed: number) {
  const r = seeded(seed);
  const pick = <T>(list: Array<T>) => list[Math.floor(r() * list.length)];
  const windows = pulseClientWindows(NOW);
  const tableCount = Math.floor(r() * 4);
  const tables = Array.from({ length: tableCount + 1 }, (_, i) => ({
    id: `t${i}`,
    client_id: i === tableCount && r() < 0.5 ? "other" : "c1",
    integration_type: pick(TYPES),
    campaign_active: r() < 0.8,
    integration_settings: {
      ad_account_id: r() < 0.7 ? `act_${i}` : undefined,
      campaign_type: pick([undefined, "leads", "ecommerce", "traffic"]),
      last_meta_activity:
        r() < 0.3 ? { at: "2026-12-01T10:00:00Z", type: "edit" } : undefined,
    },
  }));
  const active = tables.filter(
    (t) => t.campaign_active && t.client_id === "c1",
  );
  const off = tables.filter((t) => !t.campaign_active && t.client_id === "c1");
  const rows: Array<any> = [];
  for (const table of tables) {
    for (let n = Math.floor(r() * 40); n > 0; n--) {
      const day = new Date(NOW.getTime() - Math.floor(r() * 45) * 86400000);
      const campaign = pick(["A", "B", "C", "D"]);
      rows.push({
        id: `r${rows.length.toString().padStart(4, "0")}`,
        table_id: table.id,
        data: {
          date: day.toISOString().slice(0, 10),
          campaign_name: campaign,
          campaign_id: `cmp-${campaign}`,
          spend: Math.round(r() * 50000) / 100,
          leads: pick([0, 0, 1, 2, 5]),
          results: pick([0, 1, 3]),
          purchases: pick([0, 0, 1, 4]),
          purchase_value: Math.round(r() * 90000) / 100,
          conversions: pick([0, 1, 2]),
          campaign_objective: pick([
            undefined,
            "OUTCOME_LEADS",
            "OUTCOME_SALES",
            "LINK_CLICKS",
          ]),
          result_kind: pick([undefined, "leads", "purchases"]),
          entity_level: pick([undefined, "campaign", "ad"]),
        },
      });
    }
  }
  const log: Array<string> = [];
  const client = {
    id: "c1",
    name: "Client",
    agency_id: "a1",
    services: pick([["ppc_meta"], ["ppc_google"], ["ppc_meta", "ppc_google"]]),
    is_ecommerce: r() < 0.3,
    pulse_no_results_days: pick([null, 2, 3, 7]),
    agencies: r() < 0.5 ? { name: "Agency" } : null,
  };
  const ctx = {
    supabase: recordsDb(rows, log),
    tenantId: "org1",
    setting: {
      pulse_alert_rules:
        r() < 0.5 ? null : { manager: { cost: { cpl_max: 80 } } },
    },
    now: NOW,
    windows,
    metaToken: r() < 0.5 ? "token" : null,
    metaBudget: { calls: pick([0, 24, 25]) },
    reportTables: {
      allTables: tables,
      activeByClient: new Map([["c1", active]]),
      offByClient: new Map([["c1", off]]),
    },
    activeTablesByClient: new Map([["c1", active]]),
    latestCallByClient: new Map(
      r() < 0.5
        ? [
            [
              "c1",
              {
                last_client_call_at: "2026-11-20T08:00:00Z",
                last_client_call_by: "u1",
              },
            ],
          ]
        : [],
    ),
    clientCallDataAvailable: r() < 0.8,
    stoppedByClient: new Map([["c1", pick([0, 0, 1, 3])]]),
    offReportSpendByClient: new Map<string, unknown>(),
  };
  return { ctx, client, log };
}
