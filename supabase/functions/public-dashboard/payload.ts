import { dashboardAdAccountLinks } from "./dashboard-ad-account-links.ts";
import type { DashboardExtras, SharedDashboard } from "./extras.ts";
import type { ClientTable, toPublicTables } from "./share.ts";
import type { TaggedRecord } from "./table-records.ts";

/** The full dashboard share response body. */
export function buildDashboardPayload(
  dashboard: SharedDashboard,
  allTables: Array<ClientTable>,
  publicTables: ReturnType<typeof toPublicTables>,
  allRecords: Array<TaggedRecord>,
  extras: DashboardExtras,
) {
  const { seoLinked } = extras;
  return {
    dashboard: {
      id: dashboard.id,
      name: dashboard.name,
      client_id: dashboard.client_id,
      client_name: dashboard.clients?.name,
      agency_name: dashboard.agencies?.name,
      dashboard_type: dashboard.dashboard_type,
      // Required so shared Analytics keeps the leads/ecommerce choice.
      settings: dashboard.settings || {},
    },
    tables: publicTables,
    records: allRecords,
    woocommerce: extras.woo,
    shopify: extras.shopify,
    ahrefs_reports: extras.ahrefsReports,
    seo_ga_records: seoLinked.gaRecords,
    seo_gsc_records: seoLinked.gscRecords,
    gsc_multi_period: extras.gscMultiPeriod,
    maskyoo_snapshots: extras.maskyoo.snapshots,
    maskyoo_period: extras.maskyoo.period,
    seo_keyword_relevance: {
      force_relevant: seoLinked.forceRelevant,
      force_irrelevant: seoLinked.forceIrrelevant,
    },
    seo_monthly: extras.seoMonthly,
    // Built here so the response carries finished links, not account ids.
    ad_account_links: dashboardAdAccountLinks(dashboard, allTables),
    has_email_restriction: false,
  };
}
