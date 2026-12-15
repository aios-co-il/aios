import { assertEquals } from "jsr:@std/assert@1";
import { operationalSettingsPatch } from "./operational-patch.ts";

const campaign = {
  id: "24476166847",
  name: "חיפוש",
  status: "ENABLED",
  primary_status: "ELIGIBLE",
  primary_status_reasons: [],
};

/** A fake GAQL search: the time zone first, then the change events. */
function search(fail = false) {
  let calls = 0;
  return (_query: string) => {
    calls++;
    if (fail) {
      return Promise.reject(new Error("PERMISSION_DENIED"));
    }
    return Promise.resolve(
      calls === 1
        ? [{ results: [{ customer: { timeZone: "Asia/Jerusalem" } }] }]
        : [
            {
              results: [
                {
                  changeEvent: {
                    changeDateTime: "2026-12-08 11:00:00",
                    changeResourceType: "CAMPAIGN_BUDGET",
                    campaign: "customers/1/campaigns/24476166847",
                  },
                },
              ],
            },
          ],
    );
  };
}

Deno.test(
  "the patch carries the states and each campaign's last change",
  async () => {
    const patch = await operationalSettingsPatch(search(), {
      checkedAt: "2026-12-10T12:00:00.000Z",
      campaigns: [campaign],
    });

    assertEquals(patch, {
      operational_status_checked_at: "2026-12-10T12:00:00.000Z",
      operational_campaign_states: { "24476166847": campaign },
      last_campaign_changes: {
        "24476166847": {
          at: "2026-12-08T09:00:00.000Z",
          type: "CAMPAIGN_BUDGET",
        },
      },
    });
  },
);

Deno.test("parts Google did not answer are left out", async () => {
  const patch = await operationalSettingsPatch(search(true), {
    checkedAt: "2026-12-10T12:00:00.000Z",
    campaigns: null,
  });

  assertEquals(patch, {
    operational_status_checked_at: "2026-12-10T12:00:00.000Z",
  });
});
