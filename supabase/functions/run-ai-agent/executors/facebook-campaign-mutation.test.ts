import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeFacebookCampaignMutation } from "./facebook-campaign-mutation.ts";
import {
  CAMPAIGNER_SCOPE,
  executorClient,
  withGlobalFetch,
} from "./executor-client.test-fixture.ts";

describe("executeFacebookCampaignMutation", () => {
  it("does not queue a duplicate of another client's campaign", async () => {
    const fixture = executorClient(
      (request) => {
        const url = new URL(request.url);
        const select = url.searchParams.get("select");
        if (url.pathname.endsWith("/clients") && select === "agency_id") {
          return [{ agency_id: "a1" }];
        }
        if (url.pathname.endsWith("/clients") && select === "tenant_id") {
          return [{ tenant_id: "t1" }];
        }
        if (url.pathname.endsWith("/client_team")) {
          return [{ id: "link" }];
        }
        if (url.pathname.endsWith("/tenant_integrations")) {
          return [{ api_key: "token" }];
        }
        return [];
      },
      200,
      CAMPAIGNER_SCOPE,
    );

    const result = await withGlobalFetch(
      () => ({ id: "555", account_id: "999" }),
      () =>
        executeFacebookCampaignMutation(
          { client_id: "c1", campaign_id: "555" },
          { ...fixture.context, name: "duplicate_facebook_campaign" },
        ),
    );

    assertEquals(result, {
      error: "הקמפיין לא שייך ללקוח הזה — אי אפשר לשכפל אותו",
    });
    const queued = fixture.calls.filter((call) =>
      call.url.includes("/agent_approval_queue"),
    );
    assertEquals(queued, []);
  });
  for (const failure of ["missing token", "Meta error", "missing account"]) {
    it(`blocks approval with an operational error on ${failure}`, async () => {
      const fixture = executorClient(
        (request) => {
          const url = new URL(request.url);
          if (url.pathname.endsWith("/clients")) {
            return [{ agency_id: "a1", tenant_id: "t1" }];
          }
          if (url.pathname.endsWith("/client_team")) {
            return [{ id: "link" }];
          }
          if (url.pathname.endsWith("/tenant_integrations")) {
            return failure === "missing token" ? [] : [{ api_key: "token" }];
          }
          throw new Error(`Unexpected fixture request: ${url.pathname}`);
        },
        200,
        CAMPAIGNER_SCOPE,
      );
      let graphReads = 0;

      await withGlobalFetch(
        () => {
          graphReads++;
          return failure === "Meta error"
            ? { error: { message: "Unavailable" } }
            : { id: "555" };
        },
        () =>
          assertRejects(
            () =>
              executeFacebookCampaignMutation(
                { client_id: "c1", campaign_id: "555" },
                { ...fixture.context, name: "duplicate_facebook_campaign" },
              ),
            Error,
            "campaign_ownership_verification_failed",
          ),
      );

      assertEquals(graphReads, failure === "missing token" ? 0 : 1);
      assertEquals(
        fixture.calls.filter((call) =>
          call.url.includes("/agent_approval_queue"),
        ),
        [],
      );
    });
  }
});
