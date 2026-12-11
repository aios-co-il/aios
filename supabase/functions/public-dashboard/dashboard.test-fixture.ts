type Row = Record<string, unknown>;

const TENANT_ID = "aaaaaaaa-0000-4000-8000-000000000001";

const AGENCY_TENANT_ID = "bbbbbbbb-0000-4000-8000-000000000002";

export const CLIENT_ID = "11111111-2222-3333-4444-555555555555";

/** The first of last month, yyyy-MM-01, as the monthly work keys it. */
export function lastMonthKey(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 10);
}

/** Last calendar month's bounds, as the call snapshots read them. */
export function callPeriod(): { start: string; end: string } {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), 0);
  const start = new Date(end.getFullYear(), end.getMonth(), 1);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/** An active dashboard share over a client with Meta, GA, SEO, Woo and call data. */
export function dashboardTables(): Record<string, Array<Row>> {
  const dashboard = {
    id: "dash-1",
    name: "לוח לקוח",
    client_id: CLIENT_ID,
    tenant_id: TENANT_ID,
    dashboard_type: "marketing",
    settings: { mode: "leads" },
    clients: { name: "לקוח", website: "client.example", tenant_id: TENANT_ID },
    agencies: { name: "סוכנות" },
  };
  return {
    dashboard_shares: [
      { share_token: "good", is_active: true, crm_dashboards: dashboard },
      { share_token: "off", is_active: false, crm_dashboards: dashboard },
    ],
    crm_tables: [
      table("fb-ins", "facebook_insights", {}),
      table("fb-eco", "facebook_ecommerce", { access_token: "x" }),
      table("ga", "google_analytics", {}),
      table("seo", "ahrefs", { targetDomain: "seo.example" }),
    ],
    crm_records: [
      record("r-ins", "fb-ins", { date: "2026-11-02", level: "campaign" }),
      record("r-eco", "fb-eco", { date: "2026-11-02", level: "campaign" }),
      record("r-ga", "ga", { date: "2026-11-02", report_type: "daily" }),
    ],
    ahrefs_reports: [{ id: "a1", client_id: CLIENT_ID, domain: "seo.example" }],
    social_media_wordpress_sites: [
      {
        id: "site-1",
        client_id: CLIENT_ID,
        woocommerce_enabled: true,
        is_active: true,
        site_name: "חנות",
      },
    ],
    woocommerce_orders: [],
    clients: [
      {
        id: CLIENT_ID,
        tenant_id: TENANT_ID,
        agency_id: "agency-1",
        seo_keyword_relevance: { force_relevant: [" שיניים ", ""] },
      },
    ],
    agency_tenant_access: [
      {
        agency_id: "agency-1",
        accessing_tenant_id: AGENCY_TENANT_ID,
        source_tenant_id: TENANT_ID,
      },
    ],
    seo_call_snapshots: [
      {
        tenant_id: AGENCY_TENANT_ID,
        client_id: CLIENT_ID,
        period_start: callPeriod().start,
        period_end: callPeriod().end,
        category: "calls",
        incoming_count: 4,
        is_manual: false,
      },
    ],
    seo_monthly_updates: [
      { client_id: CLIENT_ID, month: lastMonthKey(), status: "up", notes: "n" },
    ],
    seo_monthly_shares: [
      {
        client_id: CLIENT_ID,
        is_active: true,
        month: lastMonthKey(),
        share_token: "month-token",
        snapshot: "not an object",
      },
    ],
  };
}

/** A crm_tables row of the client. */
function table(id: string, integrationType: string, settings: Row): Row {
  return {
    id,
    name: id,
    tenant_id: TENANT_ID,
    client_id: CLIENT_ID,
    integration_type: integrationType,
    integration_settings: settings,
    category: null,
  };
}

/** A crm_records row. */
function record(id: string, tableId: string, data: Row): Row {
  return { id, table_id: tableId, data, created_at: "2026-11-02T00:00:00Z" };
}
