import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import expected from "./snapshot.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";

const tables = {
  clients: [
    {
      id: "client-1",
      name: "Client",
      website: "https://www.example.co.il/home",
      ahrefs_domain: null,
      agency_id: "agency-1",
      tenant_id: "tenant-1",
    },
  ],
  crm_tables: [],
  ahrefs_reports: [
    {
      id: "report-1",
      tenant_id: "tenant-1",
      client_id: "client-1",
      domain: "example.co.il",
      report_date: "2026-06-01",
      metadata: { used_mode: "exact" },
      report_data: {
        tracked_keywords: [
          { keyword: "dentist", position: 4, position_prev_month: 6 },
        ],
      },
    },
  ],
};

/** Ahrefs as the snapshot meets it: a 404 first, then an answer per endpoint. */
function ahrefs(url: URL, method: string): Response {
  const path = url.pathname;
  if (path.endsWith("/management/projects")) {
    return Response.json({
      projects: [
        {
          project_id: 77,
          url: "https://example.co.il",
          mode: "domain",
          protocol: "https",
        },
      ],
    });
  }
  if (path.endsWith("/rank-tracker/overview")) {
    const first =
      url.searchParams.get("date") === "2026-06-14" &&
      url.searchParams.get("device") === "mobile";
    return Response.json({
      overviews: first
        ? [
            { keyword: "Dentist", position: 3, volume: 0, traffic: 5 },
            { keyword: "implants", best_position: 8, tags: ["a"] },
            { keyword: " " },
          ]
        : [],
    });
  }
  if (path.endsWith("/site-explorer/metrics")) {
    if (url.searchParams.get("date") === "2026-06-15") {
      return new Response("no snapshot", { status: 404 });
    }
    return Response.json({
      metrics: {
        domain_rating: 31,
        org_traffic: 1200,
        org_keywords: 0,
        backlinks: 90,
        refdomains: 12,
      },
    });
  }
  if (path.endsWith("/site-explorer/organic-keywords")) {
    return Response.json({
      keywords: url.searchParams.get("target")?.startsWith("www.")
        ? []
        : [
            {
              keyword: "dentist",
              best_position: 2,
              sum_traffic: 40,
              volume: 900,
              keyword_difficulty: 12,
              cpc: 3,
              best_position_url: "https://example.co.il/",
            },
          ],
    });
  }
  if (path.endsWith("/keywords-explorer/overview")) {
    if (method === "POST") {
      return new Response("bad", { status: 500 });
    }
    return Response.json({
      keywords: [{ keyword: "Implants", volume: 300, difficulty: 7, cpc: 2 }],
    });
  }
  return Response.json({ error: "unexpected" }, { status: 404 });
}

/** Every request one call of the function makes, in order. */
async function runSnapshot(body: Record<string, unknown>) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
    other: (url) => ahrefs(url, "GET"),
  });
  const calls: Array<{ method: string; url: string; body: unknown }> = [];

  /** The fake network: Ahrefs, the webhook, then Supabase. */
  async function network(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.clone().text();
    calls.push({
      method: request.method,
      url: `${url.hostname}${url.pathname}${url.search}`,
      body: text ? JSON.parse(text) : null,
    });
    if (url.hostname === "api.ahrefs.com") {
      return ahrefs(url, request.method);
    }
    if (url.pathname === "/functions/v1/ahrefs-webhook") {
      return Response.json({ ok: true });
    }
    return await http.fetch(request);
  }

  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        SUPABASE_ANON_KEY: "anon-key",
        AHREFS_API_KEY: "ahrefs-key",
      },
      fetch: network,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(
        new Request(SUPABASE_URL, {
          method: "POST",
          headers: { Authorization: "Bearer service-key" },
          body: JSON.stringify(body),
        }),
      );
    },
  );
  return { status: res.status, body: await res.json(), calls };
}

Deno.test({
  name: "fetch-ahrefs-snapshot sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-06-15T10:00:00Z"));
    try {
      const result = {
        full: await runSnapshot({
          clientId: "client-1",
          gsc_keywords: ["Implants", "crowns", 5, ""],
        }),
        trackedOnly: await runSnapshot({
          clientId: "client-1",
          tracked_only: true,
        }),
        missingClient: await runSnapshot({}),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./snapshot.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      time.restore();
    }
  },
});
