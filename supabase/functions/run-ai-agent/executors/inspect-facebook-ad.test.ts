import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeInspectFacebookAd } from "./inspect-facebook-ad.ts";

Deno.test(
  "Facebook ad inspection distinguishes metadata errors from valid metadata",
  async (t) => {
    const request = globalThis.fetch;
    const ad = {
      id: "ad",
      campaign_id: "campaign",
      adset_id: "adset",
      creative: { id: "creative", object_story_spec: { page_id: "page" } },
    };

    try {
      for (const errorNode of ["campaign", "adset"]) {
        await t.step(errorNode, async () => {
          const fixture = executorClient(
            (req) =>
              new URL(req.url).pathname.endsWith("/clients")
                ? { tenant_id: "t1" }
                : { api_key: "fixture-token" },
            200,
            MANAGER_SCOPE,
          );
          globalThis.fetch = (input) => {
            const url = new URL(String(input));
            assertEquals(url.hostname, "graph.facebook.com");
            const id = url.pathname.split("/").at(-1);
            if (id === "ad") {
              return Promise.resolve(Response.json(ad));
            }
            assert(id === "campaign" || id === "adset");
            return Promise.resolve(
              id === errorNode
                ? Response.json(
                    { error: { message: "denied", code: 100 } },
                    { status: 400 },
                  )
                : Response.json({
                    id,
                    name: "Valid",
                    status: "ACTIVE",
                    daily_budget: "1200",
                  }),
            );
          };

          const result = await executeInspectFacebookAd(
            { client_id: "client", ad_id: "ad" },
            fixture.context,
          );

          assert("campaign" in result && "adset" in result);
          const validNode = errorNode === "campaign" ? "adset" : "campaign";
          assertEquals(
            result[errorNode === "campaign" ? "campaign" : "adset"],
            null,
          );
          assertEquals(result[validNode], {
            id: validNode,
            name: "Valid",
            status: "ACTIVE",
            daily_budget_agorot: 1200,
            daily_budget_ils: 12,
          });
        });
      }
    } finally {
      globalThis.fetch = request;
    }
  },
);
