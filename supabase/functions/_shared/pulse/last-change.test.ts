import { assertEquals } from "jsr:@std/assert@1";
import { campaignLastChangeAt } from "./last-change.ts";

Deno.test("a Google campaign's own change history counts", () => {
  const settings = {
    last_campaign_changes: {
      "24476166847": { at: "2026-12-08T09:15:00.000Z" },
      "999": { at: "2026-12-09T09:15:00.000Z" },
    },
  };

  assertEquals(
    campaignLastChangeAt([null], settings, "24476166847"),
    "2026-12-08T09:15:00.000Z",
  );
});

Deno.test("the newest of rows, campaign update and Meta activity wins", () => {
  const settings = {
    last_campaign_updated_at: "2026-10-14T09:38:16.000Z",
    last_meta_activity: { at: "2026-12-06T08:54:00+0000" },
  };

  assertEquals(
    campaignLastChangeAt(["2026-11-29T12:18:18+0000"], settings, "1"),
    "2026-12-06T08:54:00+0000",
  );
});

Deno.test("nothing recorded gives null", () => {
  assertEquals(campaignLastChangeAt([], {}, "1"), null);
});
