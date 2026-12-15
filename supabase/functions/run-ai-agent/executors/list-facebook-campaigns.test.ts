import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeListFacebookCampaigns } from "./list-facebook-campaigns.ts";

Deno.test(
  "Facebook campaign CRM fallback selects the latest valid date and sorts campaigns",
  async () => {
    const fixture = executorClient(
      () => [],
      200,
      MANAGER_SCOPE,
      undefined,
      (url) => {
        switch (url.pathname.split("/").at(-1)) {
          case "clients":
            return { tenant_id: "t1" };
          case "tenant_integrations":
          case "crm_tables":
            return [];
          case "find_campaign_tables":
            return [{ table_id: "campaign-table" }];
          case "crm_records":
            return [
              {
                data: {
                  campaign_id: "a",
                  date: 20261231,
                  campaign_status: "NUMERIC",
                },
              },
              {
                data: {
                  campaign_id: "a",
                  date: "2026-12-05",
                  campaign_status: "OLDER",
                },
              },
              {
                data: {
                  campaign_id: "b",
                  date: "2026-12-10",
                  campaign_status: "PAUSED",
                },
              },
              {
                data: {
                  campaign_id: "a",
                  date: "2026-12-12",
                  campaign_status: "ACTIVE",
                },
              },
              {
                data: {
                  campaign_id: "c",
                  date: 20261130,
                  campaign_status: "PAUSED",
                },
              },
            ];
          default:
            throw new Error("Unexpected fixture query");
        }
      },
    );

    const result = await executeListFacebookCampaigns(
      { client_id: "client" },
      fixture.context,
    );

    assert("campaigns" in result);
    assertEquals(
      result.campaigns.map((campaign) => {
        assert("last_date" in campaign);
        return [campaign.campaign_id, campaign.last_date, campaign.status];
      }),
      [
        ["a", "2026-12-12", "ACTIVE"],
        ["b", "2026-12-10", "PAUSED"],
        ["c", null, "PAUSED"],
      ],
    );
  },
);
