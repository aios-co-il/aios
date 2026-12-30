/** An in-memory database, Graph and claude-notify for running the whole handler. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { createAdAccountWatchHandler } from "./handler.ts";
import { query, type Row } from "./rows.test-fixture.ts";

export const SERVICE_KEY = "service-key";
export const OWNER = "user-owner";
export const ORG = "org-a";
export const SENDER_ORG = "org-b";

/** One org with a client on `act_1` whose report is switched off, and its owner on the other org's report list. */
export function createWorld() {
  const tables: Record<string, Array<Row>> = {
    ad_account_watch_scopes: [
      {
        id: "scope-1",
        tenant_id: ORG,
        agency_id: "agency-1",
        recipient_user_id: OWNER,
        send_tenant_id: SENDER_ORG,
        daytime_only: true,
        enabled: true,
      },
    ],
    ad_account_watch_incidents: [],
    clients: [client("c1", "Acme"), client("c2", "Beta")],
    crm_tables: [
      report("c1", "act_1", { campaign_active: false }),
      report("c2", "2"),
    ],
    tenant_integrations: [
      {
        id: "meta-1",
        tenant_id: ORG,
        integration_type: "facebook",
        is_active: true,
        connection_visibility: "org",
        api_key: "meta-token",
      },
    ],
    tenant_users: [{ tenant_id: ORG, user_id: OWNER, role: "owner" }],
    carmen_report_recipients: [
      { tenant_id: SENDER_ORG, user_id: OWNER, phone: null, label: null },
    ],
  };
  const world = {
    tables,
    /** Graph's answer per account; an account without one answers an error. */
    accounts: {
      act_1: { account_status: 1 },
      act_2: { account_status: 1 },
    } as Record<string, Row>,
    billingAds: new Set<string>(),
    notifyAnswer: { sent: true, status: "sent" } as Row,
    notified: [] as Array<Row>,
    batchSizes: [] as Array<number>,
    urls: [] as Array<string>,
    /** Tokens Graph rejects for the whole batch. */
    rejectedTokens: new Set<string>(),
    /** Runs after each Graph batch, to change the world mid-run. */
    afterBatch: () => {},
    /** One cron run at `at` (ISO); returns the response body. */
    async run(at: string, token = SERVICE_KEY) {
      const handler = createAdAccountWatchHandler({
        db: () => ({ from, rpc }) as unknown as DbClient,
        env: (name) =>
          ({
            SUPABASE_URL: "https://db.test",
            SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
          })[name],
        fetchImpl: fetchImpl as typeof fetch,
        now: () => new Date(at),
      });
      const response = await handler(
        new Request("https://db.test/fn", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      return { status: response.status, body: await response.json() };
    },
    messages: () => world.notified.map((body) => String(body.message)),
  };

  function from(table: string) {
    return query((tables[table] ??= []));
  }

  function rpc(name: string) {
    return Promise.resolve({
      data:
        name === "carmen_report_staff"
          ? [
              {
                user_id: OWNER,
                full_name: "Owner",
                phone: "0501234567",
                is_owner: true,
              },
            ]
          : [],
      error: null,
    });
  }

  async function fetchImpl(url: string | URL | Request, init?: RequestInit) {
    world.urls.push(String(url));
    const body = JSON.parse(String(init?.body));
    if (String(url).endsWith("/claude-notify")) {
      world.notified.push(body);
      return Response.json(world.notifyAnswer);
    }
    world.batchSizes.push(body.batch.length);
    if (world.rejectedTokens.has(body.access_token)) {
      return Response.json({ error: { message: "bad token" } });
    }
    const answers = Response.json(
      body.batch.map((call: { relative_url: string }) => {
        const id = call.relative_url.split(/[/?]/)[0];
        const answer = call.relative_url.includes("/ads?")
          ? { data: world.billingAds.has(id) ? [{ id: "ad-1" }] : [] }
          : world.accounts[id];
        return answer
          ? { code: 200, body: JSON.stringify(answer) }
          : {
              code: 400,
              body: JSON.stringify({ error: { message: "no access" } }),
            };
      }),
    );
    world.afterBatch();
    return answers;
  }

  return world;
}

export function client(id: string, name: string, over: Row = {}): Row {
  return {
    id,
    name,
    tenant_id: ORG,
    agency_id: "agency-1",
    status: "active",
    ...over,
  };
}

export function report(
  clientId: string,
  adAccountId: string,
  over: Row = {},
): Row {
  return {
    client_id: clientId,
    tenant_id: ORG,
    integration_type: "facebook_insights",
    integration_settings: { ad_account_id: adAccountId },
    ...over,
  };
}
