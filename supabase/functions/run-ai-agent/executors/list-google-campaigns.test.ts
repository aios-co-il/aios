import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { AccessDeniedError } from "../../_shared/auth-helpers.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { executeListGoogleCampaigns } from "./list-google-campaigns.ts";
import {
  CAMPAIGNER_SCOPE,
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";

const NO_CONNECTION = { error: "אין חיבור Google Ads פעיל לטננט" };

describe("executeListGoogleCampaigns", () => {
  it("refuses a campaigner's customer_id with no client of theirs", async () => {
    const fixture = executorClient(() => [], 200, CAMPAIGNER_SCOPE);

    await assertRejects(
      () =>
        executeListGoogleCampaigns(
          { customer_id: "1234567890" },
          fixture.context,
        ),
      AccessDeniedError,
    );

    const integrationReads = fixture.calls.filter((call) =>
      call.url.includes("/tenant_integrations"),
    );
    assertEquals(integrationReads, []);
  });

  for (const args of [{ customer_id: "1234567890" }, { client_id: "c1" }]) {
    it(`asks an unlinked campaigner to add their phone before reading ${Object.keys(args)[0]}`, async () => {
      const fixture = executorClient(() => [], 200, {
        callerRole: "campaigner",
        callerScope: {
          callerCampaignerId: null,
          isManagerRole: false,
          isTeamManager: false,
          managedAgencyIds: [],
          accessibleTenantIds: ["t1", "shared"],
        },
      });

      const error = await assertRejects(
        () => executeListGoogleCampaigns(args, fixture.context),
        AccessDeniedError,
      );

      assertEquals(error.message.includes("אזור האישי"), true);
      assertEquals(fixture.calls, []);
    });
  }

  it("lets a campaigner read a customer linked to an assigned client", async () => {
    const fixture = executorClient(
      (request) => {
        const url = new URL(request.url);
        const select = url.searchParams.get("select");
        if (url.pathname.endsWith("/clients") && select === "id") {
          return [{ id: "c1" }];
        }
        if (url.pathname.endsWith("/clients")) {
          return [{ agency_id: "a1" }];
        }
        if (url.pathname.endsWith("/client_team")) {
          return [{ id: "link" }];
        }
        return [];
      },
      200,
      CAMPAIGNER_SCOPE,
    );

    const result = await executeListGoogleCampaigns(
      { customer_id: "123-456-7890" },
      fixture.context,
    );

    assertEquals(result, NO_CONNECTION);
  });

  it("keeps a manager's customer_id read without a client lookup", async () => {
    const fixture = executorClient(() => [], 200, MANAGER_SCOPE);

    const result = await executeListGoogleCampaigns(
      { customer_id: "1234567890" },
      fixture.context,
    );

    assertEquals(result, NO_CONNECTION);
    const clientReads = fixture.calls.filter(
      (call) =>
        call.url.includes("/clients") || call.url.includes("/crm_tables"),
    );
    assertEquals(clientReads, []);
  });

  it("reads stored tokens through the injected service client", async () => {
    const fixture = executorClient(
      (request) => {
        const url = new URL(request.url);
        if (url.pathname.endsWith("/tenant_integrations")) {
          return [{ id: "gads-1", settings: null, api_key: null }];
        }
        if (url.pathname.endsWith("/rpc/google_integration_tokens")) {
          return [
            {
              integration_id: "gads-1",
              access_token: null,
              refresh_token: null,
            },
          ];
        }
        throw new Error(`Unexpected fixture request: ${url.pathname}`);
      },
      200,
      MANAGER_SCOPE,
    );

    const result = await executeListGoogleCampaigns(
      { customer_id: "1234567890" },
      fixture.context,
    );

    assertEquals(result, NO_CONNECTION);
    const tokenReads = fixture.calls.filter((call) =>
      call.url.endsWith("/rpc/google_integration_tokens"),
    );
    assertEquals(tokenReads.length, 1);
    assertEquals(tokenReads[0].method, "POST");
    assertEquals(tokenReads[0].body, { p_integration_ids: ["gads-1"] });
  });

  it("lists campaigns with a connection that has only the table's real columns", async () => {
    const row = {
      id: "gads-1",
      settings: { refresh_token: "stored-refresh" },
      api_key: null,
    };
    const fixture = executorClient(
      (request) => {
        const url = new URL(request.url);
        if (url.pathname.endsWith("/rpc/google_integration_tokens")) {
          return [];
        }
        // PostgREST refuses a select that names a column the table lacks.
        const unknown = (url.searchParams.get("select") ?? "")
          .split(",")
          .filter((column) => !(column in row));
        return unknown.length === 0
          ? [row]
          : Response.json(
              { code: "42703", message: `column ${unknown} does not exist` },
              { status: 400 },
            );
      },
      200,
      MANAGER_SCOPE,
    );

    const result = await withRuntime(
      {
        env: {
          GOOGLE_CLIENT_ID: "test-client",
          GOOGLE_CLIENT_SECRET: "test-secret",
          GOOGLE_ADS_DEVELOPER_TOKEN: "test-developer",
        },
        fetch: (input) =>
          Promise.resolve(
            Response.json(
              String(input).startsWith("https://oauth2.googleapis.com/")
                ? { access_token: "fresh-access" }
                : { results: [{ campaign: { id: "55", name: "Brand" } }] },
            ),
          ),
      },
      () =>
        executeListGoogleCampaigns(
          { customer_id: "1234567890" },
          fixture.context,
        ),
    );

    assertEquals(result.error, undefined);
    assertEquals(result.count, 1);
    assertEquals(result.campaigns?.[0].campaign_id, "55");
  });
});
