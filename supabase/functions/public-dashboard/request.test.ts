import { assertEquals } from "jsr:@std/assert";
import { createHandler } from "./request.ts";
import {
  CLIENT_ID,
  callPeriod,
  dashboardTables,
  lastMonthKey,
} from "./dashboard.test-fixture.ts";
import { fakeDb } from "./request.test-fixture.ts";

const BASE = "https://x.supabase.co/functions/v1/public-dashboard";

const WINDOW = "custom_start=2026-11-01&custom_end=2026-11-30";

/** A handler over the fake tables, and how many clients it created. */
function handlerOver(tables: Record<string, Array<Record<string, unknown>>>) {
  const { db, writes } = fakeDb(tables);
  const created = { count: 0 };
  const handle = createHandler(() => {
    created.count += 1;
    return db;
  });
  return { handle, writes, created };
}

/** The ids of a list of rows. */
function ids(rows: Array<{ id: string }>): Array<string> {
  return rows.map((row) => row.id);
}

Deno.test("preflight answers with the CORS headers", async () => {
  const { handle } = handlerOver({});

  const res = await handle(new Request(BASE, { method: "OPTIONS" }));

  assertEquals(res.status, 200);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
});

Deno.test("a read without a token is refused before any read", async () => {
  const { handle, created } = handlerOver({});

  const res = await handle(new Request(BASE));

  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "Missing token" });
  assertEquals(created.count, 0);
});

Deno.test("an inactive share is not found", async () => {
  const { handle } = handlerOver(dashboardTables());

  const res = await handle(new Request(`${BASE}?token=off`));

  assertEquals(res.status, 404);
  assertEquals(await res.json(), { error: "Invalid or inactive share link" });
});

Deno.test("a reversed custom window is refused", async () => {
  const { handle } = handlerOver(dashboardTables());

  const res = await handle(
    new Request(
      `${BASE}?token=good&custom_start=2026-12-01&custom_end=2026-11-01`,
    ),
  );

  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "Invalid date range" });
});

Deno.test(
  "the Meta levels read returns only Meta rows and every table",
  async () => {
    const { handle } = handlerOver(dashboardTables());

    const res = await handle(
      new Request(`${BASE}?token=good&${WINDOW}&levels=meta`),
    );
    const body = await res.json();

    assertEquals(Object.keys(body), ["tables", "records"]);
    assertEquals(ids(body.tables), ["fb-ins", "fb-eco", "ga", "seo"]);
    assertEquals(ids(body.records), ["r-eco"]);
  },
);

Deno.test(
  "a dashboard share returns its tables, records and every extra",
  async () => {
    const { handle, writes } = handlerOver(dashboardTables());

    const res = await handle(new Request(`${BASE}?token=good&${WINDOW}`));
    const body = await res.json();

    assertEquals(res.status, 200);
    assertEquals(body.dashboard, {
      id: "dash-1",
      name: "לוח לקוח",
      client_id: CLIENT_ID,
      client_name: "לקוח",
      agency_name: "סוכנות",
      dashboard_type: "marketing",
      settings: { mode: "leads" },
    });
    assertEquals(body.tables[1].integration_settings, {});
    assertEquals(ids(body.records), ["r-eco", "r-ga"]);
    assertEquals(body.woocommerce, {
      sites: [
        {
          id: "site-1",
          client_id: CLIENT_ID,
          woocommerce_enabled: true,
          is_active: true,
          site_name: "חנות",
        },
      ],
      orders: [],
    });
    assertEquals(ids(body.ahrefs_reports), ["a1"]);
    assertEquals(body.seo_ga_records, [
      { id: "r-ga", data: { date: "2026-11-02", report_type: "daily" } },
    ]);
    assertEquals(body.seo_gsc_records, []);
    assertEquals(body.gsc_multi_period, null);
    assertEquals(body.maskyoo_period, callPeriod());
    assertEquals(body.maskyoo_snapshots.length, 1);
    assertEquals(body.seo_keyword_relevance, {
      force_relevant: ["שיניים"],
      force_irrelevant: [],
    });
    assertEquals(body.seo_monthly, {
      client_name: "לקוח",
      domain: "seo.example",
      share_token: "month-token",
      months: [
        {
          month: lastMonthKey(),
          status: "up",
          work: {},
          notes: "n",
          share_token: "month-token",
          snapshot: null,
        },
      ],
    });
    assertEquals(body.has_email_restriction, false);
    assertEquals(writes, []);
  },
);

Deno.test(
  "a dashboard without a client skips the client's extras",
  async () => {
    const tables = dashboardTables();
    const share = tables.dashboard_shares[0] as Record<string, unknown>;
    share.crm_dashboards = {
      ...(share.crm_dashboards as Record<string, unknown>),
      client_id: null,
      clients: null,
    };
    const { handle } = handlerOver(tables);

    const res = await handle(new Request(`${BASE}?token=good&${WINDOW}`));
    const body = await res.json();

    assertEquals(body.tables, []);
    assertEquals(body.woocommerce, { sites: [], orders: [] });
    assertEquals(body.maskyoo_period, null);
    assertEquals(body.seo_monthly, {
      client_name: "לוח לקוח",
      domain: null,
      share_token: null,
      months: [],
    });
  },
);
