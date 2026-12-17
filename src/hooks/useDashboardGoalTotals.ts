import { useMemo } from "react";
import { summarizeGoogleAdsCampaigns } from "@/components/dynamic-tables/GoogleAdsCampaignSection/summarizeGoogleAdsCampaigns";
import type { FacebookCampaignRow } from "@/lib/adsMetrics";
import type { ReportCampaignGoal } from "@/lib/campaignGoals";
import {
  combinedDashboardLeads,
  combinedDashboardSales,
  dashboardCampaignMode,
  type DashboardCombinedSales,
  type DashboardStore,
} from "@/lib/dashboardCombinedFigures";
import { dashboardStore } from "@/lib/dashboardStore";
import {
  summarizeDashboardGoals,
  type DashboardGoalSummary,
} from "@/lib/dashboardGoalSummary";
import type {
  GoogleAdsRowData,
  GoogleReportTable,
} from "@/lib/googleCampaignGoals";

/** A record of the dashboard's tab, tagged with its table by either page. */
export type DashboardTotalsRecord = {
  _source?: string;
  _tableId?: string;
  _integrationSettings?: Record<string, unknown> | null;
  data?: (GoogleAdsRowData & Record<string, unknown>) | null;
};

export type DashboardGoalTotalsParams = {
  showAll: boolean;
  facebook: Record<ReportCampaignGoal, Array<FacebookCampaignRow>>;
  records: Array<DashboardTotalsRecord>;
  tables: Array<GoogleReportTable>;
  woo: { revenue: number; orders: number };
  shopify?: { revenue: number; orders: number };
};

export type DashboardGoalTotalsInput = DashboardGoalTotalsParams;

export type DashboardGoalTotals = {
  dashboardGoals: DashboardGoalSummary;
  store: DashboardStore | null;
  dashboardCampaignType: "ecommerce" | "leads";
  combinedSales: DashboardCombinedSales;
  combinedLeads: { leads: number; cpl: number };
};

/**
 * The "All" tab's goals, store, KPI mode and combined figures, the same on the
 * internal dashboard and its share link.
 */
export function useDashboardGoalTotals({
  showAll,
  facebook,
  records,
  tables,
  woo: { revenue, orders },
  shopify,
}: DashboardGoalTotalsInput): DashboardGoalTotals {
  return useMemo(
    () =>
      dashboardGoalTotals({
        showAll,
        facebook,
        records,
        tables,
        woo: { revenue, orders },
        shopify,
      }),
    [showAll, facebook, records, tables, revenue, orders, shopify],
  );
}

/**
 * Each campaign counts toward its own goal, as on the platform tabs, and the
 * store is decided by dashboardStore from the same records on both pages.
 */
export function dashboardGoalTotals(
  input: DashboardGoalTotalsParams,
): DashboardGoalTotals {
  const googleRecords = input.showAll
    ? input.records.filter((record) => record._source === "google_ads")
    : [];
  const dashboardGoals = summarizeDashboardGoals({
    facebook: input.facebook,
    google: summarizeGoogleAdsCampaigns(googleRecords, input.tables).campaigns,
  });
  const store = dashboardStore(
    input.records,
    input.woo,
    input.shopify ?? { revenue: 0, orders: 0 },
  );
  return {
    dashboardGoals,
    store,
    dashboardCampaignType: dashboardCampaignMode(
      dashboardGoals,
      store,
      input.tables,
    ),
    combinedSales: combinedDashboardSales(dashboardGoals, store),
    combinedLeads: combinedDashboardLeads(dashboardGoals),
  };
}
