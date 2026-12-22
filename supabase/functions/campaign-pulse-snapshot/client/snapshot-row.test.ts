import { assertEquals } from "jsr:@std/assert@1";
import { snapshotRow, type SnapshotRowInput } from "./snapshot-row.ts";

function input(status: string): SnapshotRowInput {
  const metrics = {
    spend: 100,
    outcomes: 4,
    efficiency: 25,
    changePct: 12.345,
  };
  return {
    tenantId: "t1",
    client: { id: "c1", agency_id: null },
    now: new Date("2026-12-13T08:00:00Z"),
    scored: {
      leadMetrics: metrics,
      ecommerceMetrics: { ...metrics, revenue: 0, changePct: -7.891 },
      freshest: null,
      goalMode: "leads",
      campaignBreakdown: [],
    },
    statuses: { status, leadStatus: status, ecommerceStatus: null },
    flags: {},
    isEcommerce: false,
    lastMetaChange: {
      at: null,
      type: null,
      actor: null,
      object: null,
      availability: "none",
    },
    latestCall: null,
    noRecentClientCall: null,
  } as unknown as SnapshotRowInput;
}

Deno.test("an inactive client keeps no change from before the pause", () => {
  const row = snapshotRow(input("inactive"));
  assertEquals(row.cpl_change_pct, null);
  assertEquals(row.roas_change_pct, null);
});

Deno.test("a running client keeps its rounded change", () => {
  const row = snapshotRow(input("healthy"));
  assertEquals(row.cpl_change_pct, 12.3);
  assertEquals(row.roas_change_pct, -7.9);
});
