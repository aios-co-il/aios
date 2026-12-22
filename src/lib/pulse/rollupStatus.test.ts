import { expect, test } from "vitest";

import { rollupStatusFromCampaigns } from "./rollupStatus";

/** A Meta lead campaign row with this delivery status. */
function row(id: string, delivery_status: string | null) {
  return {
    table_id: "t-meta",
    platform: "meta",
    goal: "leads",
    campaign_key: `meta:id:${id}`,
    campaign_id: id,
    campaign_name: `C${id}`,
    spend_7d: 50,
    outcomes_7d: 2,
    revenue_7d: 0,
    status: "healthy",
    status_reason: "ok",
    delivery_status,
  } as Parameters<typeof rollupStatusFromCampaigns>[0][number];
}

test("paused, removed and ended together are inactive", () => {
  const result = rollupStatusFromCampaigns([
    row("1", "paused"),
    row("2", "removed"),
    row("3", "ended"),
  ]);
  expect(result.status).toBe("inactive");
  expect(result.status_reason).toContain("אין קמפיין פעיל");
});

test("an unknown delivery status counts as running, not inactive", () => {
  expect(
    rollupStatusFromCampaigns([row("1", "paused"), row("2", null)]).status,
  ).toBe("healthy");
});

test("an ended campaign next to an active one uses the active campaign", () => {
  expect(
    rollupStatusFromCampaigns([row("1", "ended"), row("2", "active")]).status,
  ).toBe("healthy");
});
