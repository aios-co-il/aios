import type { ShareDashboardRow } from "./dashboard-ad-account-links.ts";
import type { DashboardDb } from "./http.ts";
import { loadAhrefsReports } from "./seo/ahrefs.ts";
import {
  type GscMultiPeriod,
  loadGscMultiPeriod,
} from "./seo/gsc-multi-period.ts";
import { type SeoLinked, loadSeoLinked } from "./seo/linked.ts";
import { type MaskyooResult, loadMaskyoo } from "./seo/maskyoo.ts";
import { type SeoMonth, loadSeoMonthlyWork } from "./seo/monthly.ts";
import type { TaggedRecord } from "./table-records.ts";
import { type ShopifyResult, loadShopify } from "./shopify.ts";
import { type WooResult, loadWoo } from "./woo.ts";

/** The dashboard row as the share reads it. */
export type SharedDashboard = ShareDashboardRow & {
  id: string;
  name: string | null;
  client_id: string | null;
  tenant_id: string;
  dashboard_type?: string | null;
  settings?: Record<string, unknown> | null;
  clients?:
    | (NonNullable<ShareDashboardRow["clients"]> & {
        name?: string | null;
        website?: string | null;
      })
    | null;
  agencies?: { name?: string | null } | null;
};

/** The client's monthly SEO work, in public-table's payload shape. */
export type SeoMonthly = {
  client_name: string | null;
  domain: string | null;
  share_token: string | null;
  months: Array<SeoMonth>;
};

/** The SEO, WooCommerce and call data the full read adds to the records. */
export type DashboardExtras = {
  ahrefsReports: Array<Record<string, unknown>>;
  woo: WooResult;
  shopify: ShopifyResult;
  seoLinked: SeoLinked;
  seoMonthly: SeoMonthly;
  maskyoo: MaskyooResult;
  gscMultiPeriod: GscMultiPeriod | null;
};

/**
 * Reads the Ahrefs reports, Woo orders, linked SEO data and monthly work
 * together, then the call snapshots and the live GSC comparison, which need
 * the tenants and site the SEO lookup finds.
 */
export async function loadDashboardExtras(
  supabase: DashboardDb,
  dashboard: SharedDashboard,
  allRecords: Array<TaggedRecord>,
  wooRange: { start: string | null; end: string | null },
): Promise<DashboardExtras> {
  const [ahrefsReports, woo, shopify, seoLinked, monthlyWork] =
    await Promise.all([
      loadAhrefsReports(supabase, dashboard.client_id),
      loadWoo(supabase, dashboard.client_id, wooRange),
      loadShopify(supabase, dashboard.client_id, wooRange),
      loadSeoLinked(supabase, dashboard, allRecords),
      loadSeoMonthlyWork(supabase, dashboard.client_id),
    ]);
  const maskyoo = await loadMaskyoo(
    supabase,
    seoLinked.tenantIds.length > 0
      ? seoLinked.tenantIds
      : [dashboard.tenant_id],
    seoLinked.targetClientId || dashboard.client_id,
  );
  const gscMultiPeriod = await loadGscMultiPeriod(
    supabase,
    seoLinked.linkedGscSiteUrl,
    seoLinked.tenantIds,
  );
  return {
    ahrefsReports,
    woo,
    shopify,
    seoLinked,
    seoMonthly: {
      client_name: dashboard.clients?.name || dashboard.name || null,
      domain: seoLinked.targetDomain || dashboard.clients?.website || null,
      share_token: monthlyWork.share_token,
      months: monthlyWork.months,
    },
    maskyoo,
    gscMultiPeriod,
  };
}
