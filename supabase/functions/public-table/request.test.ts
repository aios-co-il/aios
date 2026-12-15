import { assertEquals } from "jsr:@std/assert";
import { createHandler } from "./request.ts";
import {
  TABLE_ID,
  TENANT_ID,
  facebookShareTables,
  fakeDb,
} from "./request.test-fixture.ts";

const BASE = "https://x.supabase.co/functions/v1/public-table";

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

/** A POST with a JSON body. */
function post(body: unknown): Request {
  return new Request(BASE, { method: "POST", body: JSON.stringify(body) });
}

describeHandler();

/** Pins public-table's request contract before and after the folder split. */
function describeHandler() {
  Deno.test("preflight answers with the CORS headers", async () => {
    const { handle } = handlerOver({});

    const res = await handle(new Request(BASE, { method: "OPTIONS" }));

    assertEquals(res.status, 200);
    assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  });

  Deno.test(
    "a manual ROI save without a token is refused before any read",
    async () => {
      const { handle, created } = handlerOver(facebookShareTables());

      const res = await handle(post({ manual_roi: { closures: 2 } }));

      assertEquals(res.status, 400);
      assertEquals(await res.json(), { error: "Missing token or manual_roi" });
      assertEquals(created.count, 0);
    },
  );

  Deno.test("a manual ROI save on an inactive share is not found", async () => {
    const { handle, writes } = handlerOver(facebookShareTables());

    const res = await handle(
      post({ token: "off", manual_roi: { closures: 2 } }),
    );

    assertEquals(res.status, 404);
    assertEquals(writes, []);
  });

  Deno.test(
    "a manual ROI save keeps the other settings and coerces numbers",
    async () => {
      const { handle, writes } = handlerOver(facebookShareTables());

      const res = await handle(
        post({ token: "good", manual_roi: { closures: "3", revenue: null } }),
      );

      assertEquals(await res.json(), { success: true });
      assertEquals(writes, [
        {
          table: "crm_tables",
          op: "update",
          values: {
            integration_settings: {
              manual_roi: { closures: 3, revenue: null },
              access_token: "x",
            },
          },
          filters: [["id", TABLE_ID]],
        },
      ]);
    },
  );

  Deno.test("a read without a token is refused", async () => {
    const { handle } = handlerOver({});

    const res = await handle(new Request(BASE));

    assertEquals(res.status, 400);
    assertEquals(await res.json(), { error: "Missing token" });
  });

  Deno.test("a read of an inactive share is not found", async () => {
    const { handle } = handlerOver(facebookShareTables());

    const res = await handle(new Request(`${BASE}?token=off`));

    assertEquals(res.status, 404);
    assertEquals(await res.json(), { error: "Invalid or inactive share link" });
  });

  Deno.test("a reversed custom window is refused", async () => {
    const { handle } = handlerOver(facebookShareTables());

    const res = await handle(
      new Request(
        `${BASE}?token=good&custom_start=2026-12-01&custom_end=2026-11-01`,
      ),
    );

    assertEquals(res.status, 400);
    assertEquals(await res.json(), { error: "Invalid date range" });
  });

  Deno.test(
    "a table share returns the window's rows, undated rows and public settings",
    async () => {
      const { handle } = handlerOver(facebookShareTables());

      const res = await handle(
        new Request(
          `${BASE}?token=good&custom_start=2026-11-10&custom_end=2026-11-30`,
        ),
      );
      const body = await res.json();

      assertEquals(res.status, 200);
      assertEquals(body.table, {
        id: TABLE_ID,
        name: "דוח פייסבוק",
        integration_type: "facebook",
        category: null,
        integration_settings: { manual_roi: { closures: 1 } },
        agency_name: null,
      });
      assertEquals(
        body.records.map((r: { id: string }) => r.id),
        ["r2", "r4"],
      );
      assertEquals(body.fields, [
        { id: "f1", table_id: TABLE_ID, name: "date" },
      ]);
      assertEquals(body.has_email_restriction, false);
    },
  );

  Deno.test(
    "an SEO share builds once, caches the body and serves the cache next",
    async () => {
      const tables = seoShareTables();
      const { handle, writes } = handlerOver(tables);

      const first = await handle(
        new Request(`${BASE}?token=seo&seo_part=core`),
      );
      const body = await first.json();

      assertEquals(first.headers.get("X-Cache"), "MISS");
      assertEquals(
        body.ahrefs_reports.map((r: { id: string }) => r.id),
        ["a2"],
      );
      assertEquals(body.ahrefs_reports[0].report_data, {
        domain: "example.com",
      });
      assertEquals(body.gsc_records, []);
      assertEquals(body.seo_monthly.months, []);
      assertEquals(
        writes.map((w) => [w.table, w.op, w.values?.share_token]),
        [["seo_share_response_cache", "upsert", "seo:core"]],
      );

      const second = await handle(
        new Request(`${BASE}?token=seo&seo_part=core`),
      );

      assertEquals(second.headers.get("X-Cache"), "HIT");
      assertEquals((await second.json()).ahrefs_reports, body.ahrefs_reports);
    },
  );

  Deno.test(
    "a cached SEO body is sent with the table's live public settings",
    async () => {
      const tables = {
        ...seoShareTables(),
        seo_share_response_cache: [
          {
            share_token: "seo",
            expires_at: "2999-01-01T00:00:00Z",
            payload: {
              table: { id: "t", integration_settings: { access_token: "old" } },
            },
          },
        ],
      };
      const { handle, writes } = handlerOver(tables);

      const res = await handle(new Request(`${BASE}?token=seo`));

      assertEquals(res.headers.get("X-Cache"), "HIT");
      assertEquals((await res.json()).table.integration_settings, {
        targetDomain: "example.com",
      });
      assertEquals(writes, []);
    },
  );
}

/** An Ahrefs table share with reports for two domains and no client. */
function seoShareTables() {
  const table = {
    id: "dddddddd-0000-4000-8000-000000000004",
    name: "SEO",
    tenant_id: TENANT_ID,
    client_id: null,
    integration_type: "ahrefs",
    integration_settings: { targetDomain: "example.com" },
  };
  return {
    table_shares: [{ share_token: "seo", is_active: true, crm_tables: table }],
    crm_tables: [table],
    ahrefs_reports: [
      {
        id: "a1",
        tenant_id: TENANT_ID,
        domain: "other.com",
        report_data: { domain: "other.com" },
      },
      {
        id: "a2",
        tenant_id: TENANT_ID,
        domain: "www.example.com",
        report_data: { domain: "example.com", raw_dump: [1, 2, 3] },
      },
    ],
  };
}
