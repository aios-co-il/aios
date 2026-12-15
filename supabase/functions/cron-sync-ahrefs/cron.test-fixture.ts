/** The world cron-sync-ahrefs meets in its tests: SEO tables, clients, reports. */

/** An ahrefs crm_table with these settings and table fields. */
function seoTable(
  id: string,
  settings: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    tenant_id: "tenant-1",
    name: `SEO ${id}`,
    client_id: null,
    integration_type: "ahrefs",
    integration_settings: { data_source: "ahrefs_reports", ...settings },
    ...extra,
  };
}

export const tables = {
  crm_tables: [
    seoTable("t1", { clientId: "c-ok", country: "us", ahrefs_mode: "exact" }),
    seoTable("t2", {}, { name: "orphan" }),
    seoTable("t3", { client_id: "c-gone" }),
    seoTable("t4", { clientId: "c-nodomain" }, { name: "no hint" }),
    seoTable("t5", { clientId: "c-fail", ahrefs_project_id: 9 }),
    seoTable("t6", { clientId: "c-throw", ahrefs_protocol: "https" }),
    seoTable("t7", {}, { client_id: "c-ok2" }),
    seoTable("t8", { clientId: "c-ok", last_sync_at: "2026-06-02T00:00:00Z" }),
    seoTable("t9", { clientId: "c-recent" }),
    seoTable("t10", { data_source: "seo_unified", clientId: "c-ok2" }),
    seoTable("t11", { data_source: "gsc", clientId: "c-ok" }),
    { ...seoTable("t12", { clientId: "c-ok" }), integration_type: "facebook" },
    seoTable("t13", {
      clientId: "c-ok",
      targetDomain: "https://www.Target.co.il/x",
    }),
    seoTable("t99", { clientId: "c-bare" }, { name: "plain" }),
  ],
  clients: [
    {
      id: "c-ok",
      name: "OK",
      website: "https://ok.co.il",
      ahrefs_domain: null,
    },
    { id: "c-ok2", name: "OK2", website: null, ahrefs_domain: "ok2.com" },
    {
      id: "c-nodomain",
      name: "None",
      website: "not a site",
      ahrefs_domain: null,
    },
    { id: "c-fail", name: "Fail", website: "fail.co.il", ahrefs_domain: null },
    {
      id: "c-throw",
      name: "Throw",
      website: "throw.co.il",
      ahrefs_domain: null,
    },
    { id: "c-bare", name: "Bare", website: null, ahrefs_domain: null },
    {
      id: "c-recent",
      name: "Recent",
      website: "recent.co.il",
      ahrefs_domain: null,
    },
  ],
  ahrefs_reports: [
    {
      id: "r1",
      client_id: "c-recent",
      domain: "recent.co.il",
      received_at: "2026-06-03T00:00:00Z",
    },
    {
      id: "r2",
      client_id: "c-ok",
      domain: "old.co.il",
      received_at: "2026-04-01T00:00:00Z",
    },
    {
      id: "r3",
      client_id: "c-ok",
      domain: "older.co.il",
      received_at: "2026-03-01T00:00:00Z",
    },
    {
      id: "r4",
      client_id: "c-nodomain",
      domain: "from-report.co.il",
      received_at: "2026-02-01T00:00:00Z",
    },
  ],
};

/** fetch-ahrefs-snapshot as the cron meets it, by the clientId posted. */
export function snapshotAnswer(body: { clientId?: string }): Response {
  if (body.clientId === "c-fail") {
    return Response.json(
      { error: "quota", details: { left: 0 } },
      { status: 429 },
    );
  }
  if (body.clientId === "c-throw") {
    throw new Error("network down");
  }
  if (body.clientId === "c-ok2") {
    return new Response("not json", { status: 200 });
  }
  return Response.json({
    domain: "ok.co.il",
    keywords_count: 12,
    tracked_count: 3,
  });
}
