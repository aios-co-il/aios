/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertEquals } from "jsr:@std/assert@1";
import {
  NO_ACTIVE_CAMPAIGN_FLAG,
  clientFlagsOf,
  clientStatusOf,
} from "./client-status.ts";

// Promo, 12.12: its only campaign was paused 8.12, yet the CPL change of
// the week before the pause painted the client yellow.
const cplWarning = {
  status: "warning",
  flags: ["עלות לליד עלתה ב-57.6%"],
  stalePlatforms: [],
} as any;
const healthy = { status: "healthy", flags: [], stalePlatforms: [] } as any;

/** A lead client whose breakdown has these delivery statuses. */
function client(deliveryStatuses: Array<string | null>, stoppedCount = 0) {
  return {
    goalMode: "leads",
    leadClassification: cplWarning,
    ecommerceClassification: healthy,
    campaignBreakdown: deliveryStatuses.map((delivery_status, i) => ({
      campaign_name: `C${i}`,
      delivery_status,
      status: "healthy",
      status_reason: "קמפיין מושהה — ההוצאה בחלון היא מלפני ההשהיה",
    })),
    leadRecordCount: 5,
    stoppedCount,
  };
}

Deno.test(
  "a client whose every campaign is paused is inactive, with no CPL flag",
  () => {
    const input = client(["paused"]);
    assertEquals(clientStatusOf(input), {
      status: "inactive",
      leadStatus: "inactive",
      ecommerceStatus: null,
    });
    assertEquals(clientFlagsOf(input).flags, [NO_ACTIVE_CAMPAIGN_FLAG]);
  },
);

Deno.test("paused, removed and ended together are still inactive", () => {
  assertEquals(
    clientStatusOf(client(["paused", "removed", "ended"])).status,
    "inactive",
  );
});

Deno.test("one running or unknown campaign keeps the normal status", () => {
  assertEquals(clientStatusOf(client(["paused", "active"])).status, "warning");
  // Google rows carry no status: unknown counts as running.
  assertEquals(clientStatusOf(client(["paused", null])).status, "warning");
});

Deno.test("an open platform stop is not hidden as inactive", () => {
  assertEquals(clientStatusOf(client(["paused"], 1)).status, "warning");
});

Deno.test("a client with no campaigns in the breakdown is not inactive", () => {
  assertEquals(clientStatusOf(client([])).status, "warning");
});
