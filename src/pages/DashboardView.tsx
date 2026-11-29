import { DashboardContinentsView } from "@/components/dynamic-tables/CampaignContinents/DashboardContinentsView";
import { continentPlatforms } from "@/components/dynamic-tables/CampaignContinents/combinedContinents";
import { continentsFallbackFilter } from "@/components/dynamic-tables/CampaignContinents/continentsFallback";
import type { DashboardPlatformFilter } from "@/lib/dashboardPlatformFilter";
import { GoogleAdsCampaignSection } from "@/components/dynamic-tables/GoogleAdsCampaignSection/GoogleAdsCampaignSection";
import { DashboardAnalyticsTab } from "@/components/report-ui/dashboard/DashboardAnalyticsTab";
import { summarizeGoogleAdsCampaigns } from "@/components/dynamic-tables/GoogleAdsCampaignSection/summarizeGoogleAdsCampaigns";
import { CombinedRoasCard } from "@/components/dynamic-tables/CombinedRoasCard";
import { DashboardPlatformBreakdown } from "@/components/dynamic-tables/DashboardPlatformBreakdown/DashboardPlatformBreakdown";
import { DashboardGoalOverview } from "@/components/dynamic-tables/DashboardGoalOverview/DashboardGoalOverview";
import { FacebookReportTab } from "@/components/FacebookReportTab/FacebookReportTab";
import { hasSeveralGoals } from "@/lib/dashboardGoalSummary";
import { useDashboardGoalTotals } from "@/hooks/useDashboardGoalTotals";
import { useAdsRangeSync } from "@/hooks/useAdsRangeSync";
import {
  adsSyncLabel,
  type AdsSyncTable,
  isAdsSyncTable,
} from "@/lib/adsRangeSync/syncAdsTableRange";
import { rangeSyncFailureMessage } from "@/lib/adsRangeSync/rangeSyncFailureMessage";
import { reportRecordsQuery } from "@/lib/reportRecords";
import { CAMPAIGN_ROWS_ONLY_TYPES } from "@functions/_shared/ads-sync/dashboard-rows.ts";
import { WeeklyCampaignComparison } from "@/components/reports/WeeklyCampaignComparison";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReportKpiCard } from "@/components/report-ui/ReportKpiCard";
import { GoalReportOverview } from "@/components/report-ui/dashboard/GoalReportOverview";
import {
  dashboardRecordTables,
  dashboardReportInput,
} from "@/components/report-ui/dashboard/dashboardReportInput";
import { usePreviousReportPeriod } from "@/components/report-ui/dashboard/usePreviousReportPeriod";
import { previousPeriodOf } from "@/components/report-ui/dashboard/previousPeriod";
import { Badge } from "@/components/ui/badge";
import { CarmenLoadingScreen } from "@/components/shared/CarmenLoadingScreen";
import { Tabs } from "@/components/ui/tabs";
import {
  ResponsiveTabsList,
  type ResponsiveTabItem,
} from "@/components/ui/responsive-tabs-list";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowRight,
  Facebook,
  ShoppingCart,
  FileSpreadsheet,
  RefreshCw,
  Building2,
  Globe,
  MousePointerClick,
  User,
  Calendar as CalendarIcon,
  Activity,
  Banknote,
  Eye,
  ShoppingBag,
  Tag,
  Users,
  Wallet,
} from "lucide-react";
import { getAdAccountLinks } from "@/lib/adAccountUrl";
import { AdAccountButtons } from "@/components/reports/ReportHeader/AdAccountButtons";
import { useClientAdLinks } from "@/hooks/useClientAdLinks";
import { format } from "date-fns";
import { useTenantPath } from "@/hooks/useTenantPath";
import { toast } from "sonner";
import { AgencyDashboardContent } from "@/components/dynamic-tables/AgencyDashboardContent";
import { ShareDashboardDialog } from "@/components/dynamic-tables/ShareDashboardDialog";
import { useTenant } from "@/contexts/TenantContext";
import { SeoDashboardView } from "@/components/dynamic-tables/SeoDashboardView";
import { SeoDashboardWithGa } from "@/components/dynamic-tables/SeoDashboardWithGa";
import { SeoReportTabs } from "@/components/dynamic-tables/SeoReportTabs";
import { WooCommerceDashboard } from "@/components/dynamic-tables/WooCommerceDashboard";
import {
  getAddToCartFromData,
  getPurchasesFromData,
  getRevenueFromData,
  getSessionsFromData,
  getSpendFromData,
  getUsersFromData,
} from "@/lib/adsMetrics";
import {
  dashboardFacebookCampaigns,
  dashboardRecordGoalOf,
  dashboardRecordLeads,
} from "@/lib/dashboardCampaignGoals";
import { weeklySourceModesForTables } from "@/lib/weeklyCampaignGoals";
import {
  reportQueryOptions,
  getReportLastSyncAt,
  getReportSyncProblem,
  refetchOnMountIfEmpty,
} from "@/lib/reportQueryOptions";
import { ReportHeader } from "@/components/reports/ReportHeader/ReportHeader";
import { PreviousPeriodToggle } from "@/components/reports/PreviousPeriod/PreviousPeriodToggle";
import { usePreviousPlatformTabs } from "@/components/report-ui/dashboard/usePreviousPlatformTabs";
import { showsPreviousToggle } from "@/components/report-ui/dashboard/previousPlatformTabs";
import { DashboardDateControls } from "@/components/reports/ReportHeader/DashboardDateControls";
import { ReportDataFreshness } from "@/components/reports/ReportDataFreshness";
import {
  formatCurrency as formatCurrencyAmount,
  formatUnitCost as formatUnitCostAmount,
  getCurrencySymbol,
} from "@/lib/currency";
import {
  currencyOfSource,
  resolveDashboardCurrencies,
  spendKeyOf,
} from "@/lib/dashboardCurrencies";
import { dashboardMoneyView } from "@/components/dynamic-tables/dashboardMoneyView";
import { resolveAnalyticsReportMode } from "@/lib/analyticsReportMode";
import { getDashboardDateRange } from "@/lib/dashboardDateFilters";
import { formatReportDate, getReportCoverageGap } from "@/lib/reportCoverage";
import { dashboardTablesQueryKey } from "@/lib/invalidateReportTables";
import {
  fetchWooDashboardSummary,
  getWooDashboardDateRangeIso,
  invalidateWooDashboardQueries,
} from "@/lib/wooDashboardQueries";
import {
  shouldUseGoogleWooAttributionOverlay,
  summarizeGoogleAttributedWooOrders,
} from "@/lib/wooAttribution";
import {
  type AdsEntityLevel,
  shouldIncludeInAdsDashboardAggregate,
} from "@/lib/adsEntityLevel";
import { DashboardAdsLevels } from "@/components/reports/DashboardAdsLevels/DashboardAdsLevels";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const PLATFORM_CONFIG: Record<
  string,
  { name: string; color: string; bgColor: string }
> = {
  facebook_insights: {
    name: "Facebook",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
  },
  facebook_ecommerce: {
    name: "Facebook",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
  },
  google_ads: {
    name: "Google Ads",
    color: "text-red-500",
    bgColor: "bg-red-100",
  },
  google_analytics: {
    name: "Analytics",
    color: "text-orange-500",
    bgColor: "bg-orange-100",
  },
  google_search_console: {
    name: "Search Console",
    color: "text-green-500",
    bgColor: "bg-green-100",
  },
};

const isAdsPlatform = (source: string) =>
  ["facebook_insights", "facebook_ecommerce", "google_ads"].includes(source);
const isAnalyticsPlatform = (source: string) => source === "google_analytics";
const isFacebookPlatform = (source: string) =>
  ["facebook_insights", "facebook_ecommerce"].includes(source);
const normalizePlatformKey = (source: string) =>
  isFacebookPlatform(source) ? "facebook_insights" : source;

const matchesPlatformFilter = (
  integrationType: string,
  filter: DashboardPlatformFilter,
): boolean => {
  if (filter === "all") {
    return true;
  }
  if (filter === "facebook") {
    return isFacebookPlatform(integrationType);
  }
  if (filter === "google_ads") {
    return integrationType === "google_ads";
  }
  if (filter === "google_analytics") {
    return isAnalyticsPlatform(integrationType);
  }
  return true;
};

const formatNumber = (num: number) => {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return Math.round(num).toString();
};

const getIntegrationIcon = (type: string | null) => {
  switch (type) {
    case "facebook_insights":
    case "facebook_ecommerce":
      return <Facebook className="h-5 w-5 text-blue-600" />;
    case "google_ads":
      return (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
          <path
            d="M3.654 14.916l6.26-10.857c.68-1.18 2.184-1.59 3.361-.916l.004.003c1.178.68 1.586 2.184.909 3.361l-6.26 10.857c-.68 1.18-2.184 1.59-3.361.916l-.004-.003c-1.178-.68-1.586-2.184-.909-3.361z"
            fill="#FBBC04"
          />
          <path
            d="M14.088 14.916l6.26-10.857c.68-1.18.27-2.684-.909-3.361l-.004-.003c-1.177-.674-2.681-.264-3.361.916l-6.26 10.857c-.68 1.18-.27 2.684.909 3.361l.004.003c1.177.674 2.681.264 3.361-.916z"
            fill="#4285F4"
          />
          <circle cx="6" cy="18" r="3.5" fill="#34A853" />
        </svg>
      );
    case "google_analytics":
      return (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
          <path
            d="M20.5 18.5v-13c0-1.1-.9-2-2-2h-1c-1.1 0-2 .9-2 2v13c0 1.1.9 2 2 2h1c1.1 0 2-.9 2-2z"
            fill="#F9AB00"
          />
          <path
            d="M13.5 18.5v-7c0-1.1-.9-2-2-2h-1c-1.1 0-2 .9-2 2v7c0 1.1.9 2 2 2h1c1.1 0 2-.9 2-2z"
            fill="#E37400"
          />
          <circle cx="5" cy="18.5" r="2.5" fill="#E37400" />
        </svg>
      );
    default:
      return <FileSpreadsheet className="h-5 w-5" />;
  }
};

export default function DashboardView() {
  const { dashboardId } = useParams();
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const { currentTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [dateFilter, setDateFilter] = useState("last_7_days");
  const [customDateRange, setCustomDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});
  const customFromStr = customDateRange.from
    ? format(customDateRange.from, "yyyy-MM-dd")
    : "";
  const customToStr = customDateRange.to
    ? format(customDateRange.to, "yyyy-MM-dd")
    : "";
  const isCustomReady =
    dateFilter !== "custom" || (!!customFromStr && !!customToStr);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const adsRangeSync = useAdsRangeSync({
    tenantId: currentTenantId,
    notify: false,
  });
  const [platformFilter, setPlatformFilter] =
    useState<DashboardPlatformFilter>("all");
  // The Facebook and Google Ads tables' level, as on the report.
  const [adsLevel, setAdsLevel] = useState<AdsEntityLevel>("campaign");
  const didSetSeoDefaultRef = useRef(false);

  // Fetch dashboard
  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ["crm-dashboard", dashboardId],
    queryFn: async () => {
      if (!dashboardId) {
        throw new Error("No dashboard ID");
      }
      const { data, error } = await supabase
        .from("crm_dashboards")
        .select("*, clients(name), agencies(name)")
        .eq("id", dashboardId)
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!dashboardId,
  });

  const isAgencyDashboard = (dashboard as any)?.dashboard_type === "agency";
  const isOrganizationDashboard =
    (dashboard as any)?.dashboard_type === "organization";
  const isAgencyLikeDashboard = isAgencyDashboard || isOrganizationDashboard;

  // For organization dashboards: load all agencies (own + shared cross-tenant)
  const { data: orgAgencies = [] } = useQuery({
    queryKey: [
      "org-dashboard-agencies",
      currentTenantId,
      isOrganizationDashboard,
    ],
    queryFn: async () => {
      if (!currentTenantId) {
        return [];
      }
      const { data: shared } = await supabase
        .from("agency_tenant_access")
        .select("agency_id")
        .eq("accessing_tenant_id", currentTenantId);
      const sharedIds = (shared || []).map((r: any) => r.agency_id);
      let query = supabase.from("agencies").select("id, name").order("name");
      if (sharedIds.length > 0) {
        query = query.or(
          `tenant_id.eq.${currentTenantId},id.in.(${sharedIds.join(",")})`,
        );
      } else {
        query = query.eq("tenant_id", currentTenantId);
      }
      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!currentTenantId && isOrganizationDashboard,
  });

  const [selectedOrgAgencyId, setSelectedOrgAgencyId] = useState<string>("");
  useEffect(() => {
    if (
      isOrganizationDashboard &&
      !selectedOrgAgencyId &&
      orgAgencies.length > 0
    ) {
      setSelectedOrgAgencyId(orgAgencies[0].id);
    }
  }, [isOrganizationDashboard, orgAgencies, selectedOrgAgencyId]);

  // Fetch tables for the client
  const { data: tables = [], isPending: tablesPending } = useQuery<Array<any>>({
    queryKey: dashboardTablesQueryKey(dashboard?.client_id),
    queryFn: async () => {
      if (!dashboard?.client_id) {
        return [];
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }

      const response = await supabase.functions.invoke(
        currentTenantId
          ? `crm-tables?tenant_id=${currentTenantId}&client_id=${dashboard.client_id}`
          : `crm-tables?client_id=${dashboard.client_id}`,
        { method: "GET" },
      );
      if (response.error) {
        throw response.error;
      }
      return Array.isArray(response.data) ? response.data : [];
    },
    enabled: !!dashboard?.client_id,
    ...reportQueryOptions<Array<any>>(),
    // Bust empty lists after permission grants; keep warm cache when data exists.
    refetchOnMount: refetchOnMountIfEmpty,
  });

  const clientAdLinks = useClientAdLinks(dashboard?.client_id);
  const adAccountLinks = useMemo(
    () =>
      clientAdLinks.loading
        ? []
        : getAdAccountLinks(tables, clientAdLinks.links),
    [tables, clientAdLinks.loading, clientAdLinks.links],
  );

  const dashboardLastSyncAt = useMemo(() => {
    const stamps = tables
      .map((t: any) => getReportLastSyncAt(t))
      .filter(Boolean) as Array<string>;
    if (!stamps.length) {
      return null;
    }
    return stamps.sort().reverse()[0];
  }, [tables]);
  const dashboardSyncProblem = useMemo(
    () => getReportSyncProblem(tables),
    [tables],
  );

  // Fetch fields for all tables (for raw table display)
  const { data: tableFields = {} } = useQuery({
    queryKey: ["crm-fields-dashboard", tables.map((t: any) => t.id).join(",")],
    queryFn: async () => {
      if (tables.length === 0) {
        return {};
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }

      const fieldsMap: Record<string, Array<any>> = {};
      await Promise.all(
        tables.map(async (table: any) => {
          const response = await supabase.functions.invoke(
            `crm-fields?table_id=${table.id}`,
            { method: "GET" },
          );
          if (!response.error) {
            const fields = (response.data as any)?.fields || [];
            fieldsMap[table.id] = (fields as Array<any>).sort(
              (a: any, b: any) => a.position - b.position,
            );
          }
        }),
      );
      return fieldsMap;
    },
    enabled: tables.length > 0 && platformFilter !== "all",
  });

  // Fetch records from all tables
  const {
    data: allRecords,
    isPending: recordsPending,
    isFetching: recordsFetching,
    error: recordsError,
    dataUpdatedAt: recordsUpdatedAt,
    refetch: refetchRecords,
  } = useQuery<Array<any>>({
    queryKey: [
      "crm-records-dashboard",
      tables.map((t: any) => t.id).join(","),
      dateFilter,
      customFromStr,
      customToStr,
    ],
    queryFn: async () => {
      if (tables.length === 0) {
        return [];
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }

      const tablesToFetch = dashboardRecordTables(tables);

      const recordsPromises = tablesToFetch.map(async (table: any) => {
        const records = await queryClient.fetchQuery({
          ...reportRecordsQuery(
            supabase,
            table.id,
            dateFilter,
            customFromStr,
            customToStr,
          ),
          // Reuse fresh table data when navigating between report views.
        });
        return records.map((r) => ({
          ...r,
          _source: table.integration_type,
          _tableName: table.name,
          _tableId: table.id,
          _integrationType: table.integration_type,
        }));
      });

      const allResults = await Promise.all(recordsPromises);
      return allResults.flat();
    },
    enabled: tables.length > 0 && isCustomReady,
    ...reportQueryOptions<Array<any>>(),
    refetchOnMount: refetchOnMountIfEmpty,
  });

  const displayAllRecords = allRecords ?? [];
  const recordsInitialLoad = recordsPending && tables.length > 0;

  // Weekly comparison is independent of the dashboard's active date preset: it needs
  // every available campaign day (up to one year) to render the stacked week tables.
  const { data: weeklyRecords = [], isPending: weeklyRecordsPending } =
    useQuery<Array<any>>({
      queryKey: [
        "crm-records-dashboard-weekly",
        tables.map((t: any) => t.id).join(","),
      ],
      queryFn: async () => {
        const adsTables = tables.filter((table: any) =>
          isAdsPlatform(table.integration_type),
        );
        const results = await Promise.all(
          adsTables.map(async (table: any) => {
            // Meta's ad set and ad rows are skipped in the query; the
            // comparison sums campaign rows (CAMPAIGN_ROWS_ONLY_TYPES).
            const records = await queryClient.fetchQuery({
              ...reportRecordsQuery(
                supabase,
                table.id,
                "last_365_days",
                null,
                null,
                CAMPAIGN_ROWS_ONLY_TYPES.includes(table.integration_type)
                  ? "campaign"
                  : undefined,
              ),
            });
            return records.map((record) => ({
              ...record,
              _source: table.integration_type,
              _tableId: table.id,
            }));
          }),
        );
        return results.flat();
      },
      enabled:
        platformFilter === "weekly" &&
        tables.some((t: any) => isAdsPlatform(t.integration_type)),
      ...reportQueryOptions<Array<any>>(),
    });

  // Check if client has SEO (Ahrefs) reports — do NOT filter by UI tenant.
  // Shared-agency clients (DMM-MC) store ahrefs_reports on the home tenant;
  // RLS + client_id is enough, and a UI-tenant filter hid the SEO tab from MC.
  const { data: hasSeoReports = false } = useQuery({
    queryKey: ["has-seo-reports", dashboard?.client_id],
    queryFn: async () => {
      if (!dashboard?.client_id) {
        return false;
      }
      const { count, error } = await supabase
        .from("ahrefs_reports")
        .select("id", { count: "exact", head: true })
        .eq("client_id", dashboard.client_id)
        .limit(1);
      if (error) {
        return false;
      }
      return (count || 0) > 0;
    },
    enabled: !!dashboard?.client_id,
  });

  // SEO / WooCommerce dashboards default to "last 30 days" (monthly window + store revenue).
  const { data: hasWooCommerce = false } = useQuery({
    queryKey: ["has-woocommerce", dashboard?.client_id],
    queryFn: async () => {
      if (!dashboard?.client_id) {
        return false;
      }
      const { count, error } = await supabase
        .from("social_media_wordpress_sites" as any)
        .select("id", { count: "exact", head: true })
        .eq("client_id", dashboard.client_id)
        .eq("woocommerce_enabled", true)
        .eq("is_active", true)
        .limit(1);
      if (error) {
        console.error("[DashboardView] has-woocommerce query failed:", error);
        return false;
      }
      return (count || 0) > 0;
    },
    enabled: !!dashboard?.client_id,
  });

  useEffect(() => {
    if (didSetSeoDefaultRef.current) {
      return;
    }
    if (hasSeoReports || hasWooCommerce) {
      setDateFilter("last_30_days");
      didSetSeoDefaultRef.current = true;
    }
  }, [hasSeoReports, hasWooCommerce]);

  // WooCommerce summary range — same presets as ads/analytics (crm-records).
  const wooDateRange = useMemo(
    () =>
      getWooDashboardDateRangeIso(dateFilter, {
        customFrom: customDateRange.from,
        customTo: customDateRange.to,
      }),
    [dateFilter, customDateRange.from, customDateRange.to],
  );

  const {
    data: wooSummary = {
      revenue: 0,
      orders: 0,
      googlePaid: {
        paidOrders: 0,
        paidRevenue: 0,
        organicOrders: 0,
        organicRevenue: 0,
      },
    },
  } = useQuery({
    queryKey: [
      "woo-summary-for-totals",
      dashboard?.client_id,
      dateFilter,
      customFromStr,
      customToStr,
      wooDateRange.start,
      wooDateRange.end,
    ],
    queryFn: async () => {
      if (!dashboard?.client_id) {
        return {
          revenue: 0,
          orders: 0,
          googlePaid: {
            paidOrders: 0,
            paidRevenue: 0,
            organicOrders: 0,
            organicRevenue: 0,
          },
        };
      }
      return fetchWooDashboardSummary(dashboard.client_id, {
        start: wooDateRange.start,
        end: wooDateRange.end,
      });
    },
    enabled: !!dashboard?.client_id && hasWooCommerce,
  });

  // The per-goal report on the overview: this range, and the one before it.
  const reportCurrent = useMemo(
    () =>
      dashboardReportInput({
        records: displayAllRecords,
        tables,
        woo: hasWooCommerce
          ? { revenue: wooSummary.revenue, orders: wooSummary.orders }
          : null,
      }),
    [displayAllRecords, tables, hasWooCommerce, wooSummary],
  );
  // Off by default, like the platform reports' "השוואה לתקופה קודמת".
  const [comparePrevious, setComparePrevious] = useState(false);
  const reportPrevious = usePreviousReportPeriod({
    tables,
    dateFilter,
    customFrom: customFromStr,
    customTo: customToStr,
    clientId: dashboard?.client_id,
    hasWooCommerce,
    enabled: comparePrevious && platformFilter === "all" && isCustomReady,
  });
  // The Facebook and Google tabs compare their campaign tables the same way.
  const previousTabs = usePreviousPlatformTabs({
    tables,
    dateFilter,
    customFrom: customFromStr,
    customTo: customToStr,
    tab: platformFilter,
    enabled: comparePrevious && isCustomReady,
  });
  const reportPreviousRange = previousPeriodOf(
    getDashboardDateRange(dateFilter, new Date(), customFromStr, customToStr),
  );
  const previousTabLoading =
    platformFilter === "facebook"
      ? previousTabs.facebook === null
      : platformFilter === "google_ads"
        ? previousTabs.google === null
        : reportPrevious === null;

  // Available platforms for tab rendering
  const availablePlatforms = useMemo(() => {
    const set = new Set<string>();
    tables.forEach((t: any) => {
      if (t.integration_type) {
        set.add(t.integration_type);
      }
    });
    const platforms: Array<DashboardPlatformFilter> = [];
    if (set.has("facebook_insights") || set.has("facebook_ecommerce")) {
      platforms.push("facebook");
    }
    if (set.has("google_ads")) {
      platforms.push("google_ads");
    }
    if (set.has("google_analytics")) {
      platforms.push("google_analytics");
    }
    if (hasSeoReports) {
      platforms.push("seo");
    }
    if (hasWooCommerce) {
      platforms.push("woocommerce");
    }
    return platforms;
  }, [tables, hasSeoReports, hasWooCommerce]);

  // Travel accounts name each campaign by its destination; they get a tab per continent.
  // Meta and Google each earn a continents view when their campaign names
  // name destinations; the tab shows when either does.
  const continentsBy = useMemo(
    () => continentPlatforms(displayAllRecords),
    [displayAllRecords],
  );
  const hasContinentsTab = continentsBy.facebook || continentsBy.google;
  // A period whose campaigns stop naming destinations drops the tab; leave it too.
  useEffect(() => {
    if (platformFilter === "continents" && !hasContinentsTab) {
      setPlatformFilter(continentsFallbackFilter(availablePlatforms));
    }
  }, [platformFilter, hasContinentsTab, availablePlatforms]);

  const platformTabItems = useMemo((): Array<ResponsiveTabItem> => {
    const items: Array<ResponsiveTabItem> = [{ value: "all", label: "📊 הכל" }];
    if (
      availablePlatforms.includes("facebook") ||
      availablePlatforms.includes("google_ads")
    ) {
      items.push({
        value: "weekly",
        label: "השוואה שבועית",
        iconNode: <CalendarIcon className="h-4 w-4 text-violet-600" />,
      });
    }
    if (availablePlatforms.includes("facebook")) {
      items.push({
        value: "facebook",
        label: "Facebook",
        iconNode: <Facebook className="h-4 w-4 text-blue-600" />,
      });
    }
    if (availablePlatforms.includes("google_ads")) {
      items.push({
        value: "google_ads",
        label: "Google Ads",
        iconNode: getIntegrationIcon("google_ads"),
      });
    }
    if (hasContinentsTab) {
      items.push({
        value: "continents",
        label: "לפי יבשות",
        iconNode: <Globe className="h-4 w-4 text-sky-600" />,
      });
    }
    if (availablePlatforms.includes("google_analytics")) {
      items.push({
        value: "google_analytics",
        label: "Analytics",
        iconNode: getIntegrationIcon("google_analytics"),
      });
    }
    if (availablePlatforms.includes("seo")) {
      items.push({
        value: "seo",
        label: "SEO",
        iconNode: <Globe className="h-4 w-4 text-green-600" />,
      });
    }
    if (availablePlatforms.includes("woocommerce")) {
      items.push({
        value: "woocommerce",
        label: "WooCommerce",
        iconNode: <ShoppingCart className="h-4 w-4 text-emerald-600" />,
      });
    }
    return items;
  }, [availablePlatforms, hasContinentsTab]);

  // Filter records by platform tab AND only use daily aggregate records for Analytics
  // IMPORTANT: Use only report_type='daily' for aggregation (KPI, charts).
  // report_type='daily_source' breaks down by traffic source and would cause double-counting.
  const filteredRecords = useMemo(() => {
    return displayAllRecords.filter((record: any) => {
      const source = record._source || "unknown";
      // Platform filter
      if (!matchesPlatformFilter(source, platformFilter)) {
        return false;
      }
      // For Analytics: only use 'daily' records for accurate totals
      if (isAnalyticsPlatform(source)) {
        const data = record.data || {};
        // Only include report_type='daily' (aggregate per day)
        // Exclude: traffic_source (no date), daily_source (per-source breakdown = double counting), top_pages
        if (data.report_type !== "daily") {
          return false;
        }
      }
      // Ads sync stores campaign + adset + ad rows; dashboards aggregate at campaign level only.
      if (
        isAdsPlatform(source) &&
        !shouldIncludeInAdsDashboardAggregate(record.data, source)
      ) {
        return false;
      }
      return true;
    });
  }, [displayAllRecords, platformFilter]);

  // Ads history is only as deep as the last sync wrote, so a long preset can quietly
  // return the same totals as a short one. Name the first day that actually has data.
  const adsCoverageGap = useMemo(() => {
    const adsDates = displayAllRecords
      .filter((r: any) => isAdsPlatform(r._source || ""))
      .map((r: any) => r.data?.date);
    if (adsDates.length === 0) {
      return null;
    }
    const { startDate } = getDashboardDateRange(
      dateFilter,
      new Date(),
      customFromStr,
      customToStr,
    );
    return getReportCoverageGap(startDate, adsDates);
  }, [displayAllRecords, dateFilter, customFromStr, customToStr]);

  // All analytics records (unfiltered by report_type) for GoogleAnalyticsDashboard component
  const allAnalyticsRecords = useMemo(() => {
    return displayAllRecords
      .filter((r: any) => isAnalyticsPlatform(r._source || ""))
      .map((r: any) => ({ id: r.id, data: r.data }));
  }, [displayAllRecords]);

  // Each ads campaign's goal as its report shows it (_shared/campaign-goal/).
  const recordGoalOf = useMemo(
    () => dashboardRecordGoalOf(displayAllRecords, tables),
    [displayAllRecords, tables],
  );

  // Delivery and spend by platform, and Analytics results. Ads results are
  // counted per goal in dashboardGoals, as the reports count them.
  const summaryByPlatform = useMemo(() => {
    const platforms: Record<string, any> = {};

    filteredRecords.forEach((record: any) => {
      const rawSource = record._source || "unknown";
      const source = normalizePlatformKey(rawSource);
      if (!platforms[source]) {
        platforms[source] = {
          spend: 0,
          impressions: 0,
          clicks: 0,
          sessions: 0,
          users: 0,
          results: 0,
          revenue: 0,
          addToCart: 0,
        };
      }

      const data = record.data || {};
      if (isAnalyticsPlatform(source)) {
        platforms[source].sessions += getSessionsFromData(data);
        platforms[source].users += getUsersFromData(data);
        platforms[source].results += getPurchasesFromData(data);
        platforms[source].revenue += getRevenueFromData(data);
        platforms[source].addToCart += getAddToCartFromData(data);
      } else {
        platforms[source].spend += getSpendFromData(data);
        platforms[source].impressions += Number(data.impressions) || 0;
        platforms[source].clicks += Number(data.clicks) || 0;
      }
    });

    return platforms;
  }, [filteredRecords]);

  // Calculate total ads spend from ALL records (regardless of platform filter)
  // This ensures Analytics tab can still show spend and ROAS
  const globalAdsMetrics = useMemo(() => {
    let spend = 0,
      impressions = 0;
    displayAllRecords.forEach((record: any) => {
      const source = record._source || "unknown";
      if (isAdsPlatform(source)) {
        const data = record.data || {};
        if (data.report_type && data.report_type !== "daily") {
          return;
        }
        if (!shouldIncludeInAdsDashboardAggregate(data, source)) {
          return;
        }
        spend += getSpendFromData(data);
        impressions += Number(data.impressions) || 0;
      }
    });
    return { spend, impressions };
  }, [displayAllRecords]);

  // Total summary
  const totalSummary = useMemo(() => {
    let totalSpend = 0,
      totalImpressions = 0,
      totalClicks = 0;
    let adsSpend = 0;
    let analyticsRevenue = 0,
      analyticsPurchases = 0,
      analyticsAddToCart = 0,
      analyticsSessions = 0,
      analyticsUsers = 0;

    Object.entries(summaryByPlatform).forEach(
      ([platform, data]: [string, any]) => {
        if (isAnalyticsPlatform(platform)) {
          analyticsRevenue += data.revenue;
          analyticsPurchases += data.results;
          analyticsAddToCart += data.addToCart;
          analyticsSessions += data.sessions;
          analyticsUsers += data.users || 0;
        } else if (isAdsPlatform(platform)) {
          totalSpend += data.spend;
          totalImpressions += data.impressions;
          totalClicks += data.clicks;
          adsSpend += data.spend;
        }
      },
    );

    // When on Analytics tab, ads platforms are filtered out, so use globalAdsMetrics
    const effectiveSpend = totalSpend > 0 ? totalSpend : globalAdsMetrics.spend;
    const effectiveAdsSpend = adsSpend > 0 ? adsSpend : globalAdsMetrics.spend;
    const effectiveImpressions =
      totalImpressions > 0 ? totalImpressions : globalAdsMetrics.impressions;

    // WooCommerce is the source of truth for revenue when available.
    // GA revenue is shown as informational only and NOT summed with Woo.
    const wooRev = wooSummary.revenue || 0;
    const bottomLineRevenue = wooRev > 0 ? wooRev : analyticsRevenue;

    return {
      spend: effectiveSpend,
      impressions: effectiveImpressions,
      clicks: totalClicks,
      revenue: bottomLineRevenue,
      revenueAnalytics: analyticsRevenue,
      revenueWoo: wooRev,
      ordersWoo: wooSummary.orders || 0,
      roas_spend: effectiveAdsSpend,
      roas_value: bottomLineRevenue,
      analyticsPurchases,
      analyticsAddToCart,
      analyticsSessions,
      analyticsUsers,
    };
  }, [summaryByPlatform, globalAdsMetrics, wooSummary]);

  // Analytics source breakdown - aggregated by channel category
  const analyticsSourceBreakdown = useMemo(() => {
    const categorize = (sourceMedium: string): string => {
      const sm = sourceMedium.toLowerCase();
      if (sm.includes("facebook") || sm.includes("fb")) {
        if (sm.includes("paid") || sm.includes("cpc") || sm.includes("cpm")) {
          return "Facebook ממומן";
        }
        return "Facebook אורגני";
      }
      if (sm.includes("instagram") || sm.includes("ig")) {
        if (sm.includes("paid") || sm.includes("cpc") || sm.includes("cpm")) {
          return "Instagram ממומן";
        }
        return "Instagram אורגני";
      }
      if (sm.includes("google") || sm.includes("googleads")) {
        if (sm.includes("organic")) {
          return "Google אורגני";
        }
        if (sm.includes("cpc") || sm.includes("paid") || sm.includes("ads")) {
          return "Google ממומן";
        }
        return "Google";
      }
      if (
        sm.includes("email") ||
        sm.includes("newsletter") ||
        sm.includes("mailchimp") ||
        sm.includes("klaviyo") ||
        sm.includes("activetrail")
      ) {
        return "דיוור";
      }
      if (sm.includes("whatsapp") || sm.includes("wa.me")) {
        return "WhatsApp";
      }
      if (sm.includes("organic") || sm.includes("seo")) {
        return "אורגני";
      }
      if (
        sm === "(direct) / (none)" ||
        sm === "direct" ||
        sm.includes("(direct)") ||
        sm.includes("(none)")
      ) {
        return "ישיר (Direct)";
      }
      if (sm.includes("referral")) {
        return "הפניות (Referral)";
      }
      return "אחר";
    };

    const sources: Record<
      string,
      {
        sessions: number;
        users: number;
        purchases: number;
        revenue: number;
        addToCart: number;
      }
    > = {};
    displayAllRecords.forEach((record: any) => {
      const source = record._source || "unknown";
      if (!isAnalyticsPlatform(source)) {
        return;
      }
      const data = record.data || {};
      if (data.report_type !== "daily_source") {
        return;
      }

      const sm = data.source_medium || "Unknown";
      const category = categorize(sm);
      if (!sources[category]) {
        sources[category] = {
          sessions: 0,
          users: 0,
          purchases: 0,
          revenue: 0,
          addToCart: 0,
        };
      }
      sources[category].sessions += Number(data.sessions) || 0;
      sources[category].users += Number(data.users) || 0;
      sources[category].purchases += getPurchasesFromData(data);
      sources[category].revenue += getRevenueFromData(data);
      sources[category].addToCart += getAddToCartFromData(data);
    });
    return Object.entries(sources)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.sessions - a.sessions);
  }, [displayAllRecords]);

  // Traffic Acquisition by Channel Group
  const channelGroupBreakdown = useMemo(() => {
    const channels: Record<
      string,
      {
        sessions: number;
        engagedSessions: number;
        engagementRate: number;
        avgDuration: number;
        eventsPerSession: number;
        users: number;
        purchases: number;
        revenue: number;
        rateSum: number;
        durationSum: number;
        eventsSum: number;
        count: number;
      }
    > = {};
    displayAllRecords.forEach((record: any) => {
      const source = record._source || "unknown";
      if (!isAnalyticsPlatform(source)) {
        return;
      }
      const data = record.data || {};
      if (data.report_type !== "channel_group") {
        return;
      }

      const ch = data.channel_group || "Unknown";
      if (!channels[ch]) {
        channels[ch] = {
          sessions: 0,
          engagedSessions: 0,
          engagementRate: 0,
          avgDuration: 0,
          eventsPerSession: 0,
          users: 0,
          purchases: 0,
          revenue: 0,
          rateSum: 0,
          durationSum: 0,
          eventsSum: 0,
          count: 0,
        };
      }
      channels[ch].sessions += Number(data.sessions) || 0;
      channels[ch].engagedSessions += Number(data.engaged_sessions) || 0;
      channels[ch].users += Number(data.users) || 0;
      channels[ch].purchases += getPurchasesFromData(data);
      channels[ch].revenue += getRevenueFromData(data);
      channels[ch].rateSum += Number(data.engagement_rate) || 0;
      channels[ch].durationSum += Number(data.avg_session_duration) || 0;
      channels[ch].eventsSum += Number(data.events_per_session) || 0;
      channels[ch].count += 1;
    });
    return Object.entries(channels)
      .map(([name, d]) => ({
        name,
        sessions: d.sessions,
        engagedSessions: d.engagedSessions,
        engagementRate: d.count > 0 ? d.rateSum / d.count : 0,
        avgDuration: d.count > 0 ? d.durationSum / d.count : 0,
        eventsPerSession: d.count > 0 ? d.eventsSum / d.count : 0,
        users: d.users,
        purchases: d.purchases,
        revenue: d.revenue,
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }, [displayAllRecords]);

  // Each ads platform keeps its account's currency; amounts are never added
  // across currencies (resolveDashboardCurrencies).
  const currencies = useMemo(
    () => resolveDashboardCurrencies(tables),
    [tables],
  );

  // Daily chart data
  const dailyChartData = useMemo(() => {
    const byDate: Record<string, any> = {};

    filteredRecords.forEach((record: any) => {
      const date = record.data?.date;
      if (!date) {
        return;
      }
      const source = record._source || "unknown";
      const data = record.data || {};

      if (!byDate[date]) {
        byDate[date] = {
          date,
          spend: 0,
          revenue: 0,
          purchases: 0,
          addToCart: 0,
          sessions: 0,
          clicks: 0,
          impressions: 0,
          leads: 0,
        };
      }

      if (isAnalyticsPlatform(source)) {
        byDate[date].revenue += getRevenueFromData(data);
        byDate[date].purchases += getPurchasesFromData(data);
        byDate[date].addToCart += getAddToCartFromData(data);
        byDate[date].sessions += getSessionsFromData(data);
      } else if (isAdsPlatform(source)) {
        const spendKey = spendKeyOf(currencyOfSource(currencies, source));
        byDate[date].spend += getSpendFromData(data);
        byDate[date][spendKey] =
          (byDate[date][spendKey] ?? 0) + getSpendFromData(data);
        byDate[date].clicks += Number(data.clicks) || 0;
        byDate[date].impressions += Number(data.impressions) || 0;
        byDate[date].leads += dashboardRecordLeads(record, recordGoalOf);
      }
    });

    return Object.values(byDate)
      .sort(
        (a: any, b: any) =>
          new Date(a.date).getTime() - new Date(b.date).getTime(),
      )
      .map((d: any) => ({
        ...d,
        dateLabel: new Date(d.date).toLocaleDateString("he-IL", {
          day: "2-digit",
          month: "2-digit",
        }),
        roas: d.spend > 0 ? d.revenue / d.spend : 0,
      }));
  }, [filteredRecords, recordGoalOf, currencies]);

  // Get raw records and fields for platform-specific tabs
  const platformRawData = useMemo(() => {
    if (platformFilter === "all") {
      return { records: [], fields: [], tableIds: [] };
    }

    // Find matching tables
    const matchingTables = tables.filter((t: any) => {
      if (platformFilter === "facebook") {
        return isFacebookPlatform(t.integration_type);
      }
      if (platformFilter === "google_ads") {
        return t.integration_type === "google_ads";
      }
      if (platformFilter === "google_analytics") {
        return t.integration_type === "google_analytics";
      }
      return false;
    });

    const tableIds = matchingTables.map((t: any) => t.id);

    // Combine fields from matching tables (dedup by key)
    const fieldsMap = new Map<string, any>();
    matchingTables.forEach((t: any) => {
      const fields = tableFields[t.id] || [];
      fields.forEach((f: any) => {
        if (!fieldsMap.has(f.key)) {
          fieldsMap.set(f.key, f);
        }
      });
    });
    const fields = Array.from(fieldsMap.values()).sort(
      (a: any, b: any) => a.position - b.position,
    );

    // Get matching records
    const records = displayAllRecords.filter((r: any) =>
      tableIds.includes(r._tableId),
    );

    return { records, fields, tableIds };
  }, [platformFilter, tables, tableFields, displayAllRecords]);

  // Facebook campaign tables: each campaign under its report's goal.
  const facebookCampaignGroups = useMemo(
    () =>
      dashboardFacebookCampaigns(
        platformFilter === "facebook" ||
          platformFilter === "all" ||
          platformFilter === "continents"
          ? filteredRecords
          : [],
        recordGoalOf,
      ),
    [platformFilter, filteredRecords, recordGoalOf],
  );

  // The "All" tab's goals, store and combined figures, decided as on the
  // other dashboard page.
  const {
    dashboardGoals,
    store,
    dashboardCampaignType,
    combinedSales,
    combinedLeads,
  } = useDashboardGoalTotals({
    showAll: platformFilter === "all",
    facebook: facebookCampaignGroups,
    records: filteredRecords,
    tables,
    woo: { revenue: wooSummary.revenue, orders: wooSummary.orders },
  });

  const googleAdsSummary = useMemo(
    () =>
      summarizeGoogleAdsCampaigns(
        platformFilter === "google_ads" || platformFilter === "continents"
          ? displayAllRecords.filter(
              (r: { _source?: string }) => r._source === "google_ads",
            )
          : [],
        tables || [],
      ),
    [platformFilter, displayAllRecords, tables],
  );
  const googleAdsCampaignType = googleAdsSummary.hasEcommerce
    ? "ecommerce"
    : "leads";

  const googleAdsTableSettings = useMemo(() => {
    const gaTables = (tables || []).filter(
      (t: any) => t.integration_type === "google_ads",
    );
    return (
      gaTables.find(
        (t: any) => t.integration_settings?.use_woo_google_attribution != null,
      )?.integration_settings ?? gaTables[0]?.integration_settings
    );
  }, [tables]);

  const googleWooAttribution = wooSummary.googlePaid;
  const useGoogleWooOverlay =
    hasWooCommerce &&
    googleAdsCampaignType === "ecommerce" &&
    shouldUseGoogleWooAttributionOverlay(
      dashboard?.client_id,
      googleAdsTableSettings,
    );

  const analyticsTableIds = useMemo(
    () =>
      (tables || [])
        .filter((t: any) => t.integration_type === "google_analytics")
        .map((t: any) => t.id as string),
    [tables],
  );

  // Prefer dashboard/table saved mode; else infer from ads campaign type (leads by default).
  const analyticsReportMode = useMemo(
    () =>
      resolveAnalyticsReportMode({
        dashboardMode: (dashboard?.settings as any)?.default_report_mode,
        tables,
      }),
    [dashboard?.settings, tables],
  );

  // Amounts outside one platform (store, Analytics) follow the dashboard's
  // primary currency; each platform's own amounts use its account's.
  const dashboardCurrency = currencies.primary;
  const formatCurrency = (num: number) =>
    formatCurrencyAmount(num, dashboardCurrency);
  const formatUnitCost = (num: number) =>
    formatUnitCostAmount(num, dashboardCurrency);
  const money = dashboardMoneyView({
    currencies,
    spendBySource: Object.entries(summaryByPlatform).map(([source, data]) => ({
      source,
      spend: data.spend,
    })),
    goals: dashboardGoals,
    store,
    totalSpend: totalSummary.spend,
    leadCpl: combinedLeads.cpl,
  });

  // Group records by date for table
  const recordsByDate = useMemo(() => {
    const byDate: Record<string, Array<any>> = {};
    filteredRecords.forEach((record: any) => {
      const date = record.data?.date || "unknown";
      if (!byDate[date]) {
        byDate[date] = [];
      }
      byDate[date].push(record);
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => new Date(b).getTime() - new Date(a).getTime())
      .slice(0, 30);
  }, [filteredRecords]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    const syncToast = toast.loading("מסנכרן נתונים מכל המקורות...");
    const reloadReportRecords = async () => {
      await Promise.all(
        tables.map((table: { id: string }) =>
          queryClient.invalidateQueries({
            queryKey: ["crm-records", table.id],
            refetchType: "none",
          }),
        ),
      );
      // The tables carry each report's sync outcome: reload them too, or the
      // last failure's warning stays up after this sync succeeds.
      await queryClient.invalidateQueries({
        queryKey: dashboardTablesQueryKey(dashboard?.client_id),
      });
      return refetchRecords();
    };
    try {
      // Compute date range for analytics-style syncs (GA / GSC).
      // ALWAYS sync at least the last 120 days (regardless of display filter)
      // so switching the dashboard to a short window doesn't wipe history.
      const computeRange = () => {
        const now = new Date();
        const end = new Date(now);
        const MIN_SYNC_DAYS = 120;
        const start = new Date(now);
        let days = MIN_SYNC_DAYS;
        switch (dateFilter) {
          case "last_60_days":
            days = Math.max(60, MIN_SYNC_DAYS);
            break;
          case "last_70_days":
            days = Math.max(70, MIN_SYNC_DAYS);
            break;
          case "last_90_days":
            days = Math.max(90, MIN_SYNC_DAYS);
            break;
          case "last_120_days":
            days = MIN_SYNC_DAYS;
            break;
          case "last_180_days":
            days = 180;
            break;
          case "last_365_days":
            days = 365;
            break;
          // All shorter ranges still pull MIN_SYNC_DAYS to preserve history.
          default:
            days = MIN_SYNC_DAYS;
        }
        start.setDate(start.getDate() - days);
        return {
          startDate: start.toISOString().slice(0, 10),
          endDate: end.toISOString().slice(0, 10),
        };
      };
      const { startDate, endDate } = computeRange();

      // Ads tables sync the shown range, 30 days per request (useAdsRangeSync);
      // each table's task fails with its first failed piece.
      const adsTables: Array<AdsSyncTable & { name?: string }> =
        tables.filter(isAdsSyncTable);
      const adsRun = adsTables.length
        ? adsRangeSync.syncAsync({
            tables: adsTables,
            selection: {
              filter: dateFilter,
              customStart: customFromStr || null,
              customEnd: customToStr || null,
            },
          })
        : Promise.resolve([]);
      const adsTasks = adsTables.map((t, index) => ({
        label: adsSyncLabel(t) ?? t.name ?? t.id,
        promise: adsRun.then((results) => {
          const result = results[index];
          return result?.failure
            ? { error: rangeSyncFailureMessage(result) }
            : {};
        }),
      }));

      // Build a sync task per remaining table based on integration_type
      const tableTasks = (tables as Array<any>)
        .map((t: any) => {
          switch (t.integration_type) {
            case "google_analytics":
              return {
                label: "Google Analytics",
                promise: supabase.functions.invoke(
                  "sync-google-analytics-data",
                  {
                    method: "POST",
                    body: { tableId: t.id, startDate, endDate },
                  },
                ),
              };
            case "google_search_console":
              return {
                label: "Search Console",
                promise: supabase.functions.invoke(
                  "sync-google-search-console-data",
                  {
                    method: "POST",
                    body: { tableId: t.id, startDate, endDate },
                  },
                ),
              };
            default:
              return null;
          }
        })
        .filter(Boolean) as Array<{ label: string; promise: Promise<any> }>;

      // Fetch WooCommerce sites for this client and sync each
      const wooTasks: Array<{ label: string; promise: Promise<any> }> = [];
      if (dashboard?.client_id) {
        const { data: sites } = await supabase
          .from("social_media_wordpress_sites" as any)
          .select("id, site_name")
          .eq("client_id", dashboard.client_id)
          .eq("woocommerce_enabled", true)
          .eq("is_active", true);
        ((sites as Array<any>) || []).forEach((s: any) => {
          wooTasks.push({
            label: `WooCommerce (${s.site_name})`,
            promise: supabase.functions.invoke("sync-woocommerce-data", {
              body: { site_id: s.id },
            }),
          });
        });
      }

      const allTasks = [...adsTasks, ...tableTasks, ...wooTasks];

      if (allTasks.length === 0) {
        await reloadReportRecords();
        toast.success("הנתונים רועננו", { id: syncToast });
        return;
      }

      const results = await Promise.allSettled(allTasks.map((t) => t.promise));
      const failed: Array<string> = [];
      results.forEach((r, i) => {
        if (
          r.status === "rejected" ||
          (r.status === "fulfilled" && (r.value as any)?.error)
        ) {
          const value: unknown = r.status === "fulfilled" ? r.value : null;
          const reason =
            value && typeof value === "object" && "error" in value
              ? value.error
              : null;
          // Ads tasks name the failed days and the edge's reason.
          failed.push(
            typeof reason === "string"
              ? `${allTasks[i].label} (${reason})`
              : allTasks[i].label,
          );
        }
      });

      // Reload data from DB + bust Woo caches (tab visibility + KPI cards)
      await reloadReportRecords();
      invalidateWooDashboardQueries(queryClient, dashboard?.client_id);

      if (failed.length === 0) {
        toast.success(`סונכרנו ${allTasks.length} מקורות נתונים בהצלחה`, {
          id: syncToast,
        });
      } else {
        toast.warning(
          `סונכרנו ${allTasks.length - failed.length}/${allTasks.length}. נכשלו: ${failed.join(", ")}`,
          { id: syncToast },
        );
      }
    } catch (error: any) {
      toast.error("שגיאה ברענון: " + (error?.message || "שגיאה לא ידועה"), {
        id: syncToast,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  if (dashboardLoading) {
    return (
      <div className="container mx-auto max-w-full overflow-x-hidden py-4 px-3 sm:py-8 sm:px-4">
        <CarmenLoadingScreen
          messages={[
            "{name} {מרכיבה|מרכיב} את הדשבורד…",
            "{מושכת|מושך} את נתוני הפלטפורמות…",
          ]}
        />
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="container mx-auto max-w-full overflow-x-hidden py-4 px-3 sm:py-8 sm:px-4">
        <Card className="p-12 text-center">
          <h3 className="text-lg font-semibold mb-2">הדשבורד לא נמצא</h3>
          <Button onClick={() => navigate(buildPath("/dynamic-tables"))}>
            <ArrowRight className="ml-2 h-4 w-4" />
            חזרה לניהול דוחות
          </Button>
        </Card>
      </div>
    );
  }

  // Detect if there's actual Analytics data (any GA records present)
  const hasAnalyticsData = displayAllRecords.some((r: any) =>
    isAnalyticsPlatform(r._source),
  );
  const showAnalyticsCards =
    (platformFilter === "all" || platformFilter === "google_analytics") &&
    hasAnalyticsData;
  const showAdsCards =
    platformFilter === "all" ||
    platformFilter === "facebook" ||
    platformFilter === "google_ads";
  // WooCommerce alone is enough for revenue/ROAS cubes when GA is missing (e.g. Bilby)
  const hasWooData =
    hasWooCommerce &&
    ((wooSummary.revenue || 0) > 0 || (wooSummary.orders || 0) > 0);
  const showRevenueCards =
    (platformFilter === "all" ||
      platformFilter === "google_analytics" ||
      platformFilter === "woocommerce") &&
    (showAnalyticsCards || hasWooData || (totalSummary.revenue || 0) > 0);

  return (
    <div className="container mx-auto max-w-full overflow-x-hidden py-4 px-3 sm:py-8 sm:px-4 space-y-6">
      <ReportHeader
        title={dashboard.name}
        onBack={() => navigate(buildPath("/dynamic-tables"))}
        badges={
          (isAgencyDashboard || isOrganizationDashboard) && (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Building2 className="h-3 w-3" />
              {isAgencyDashboard ? "דשבורד סוכנות" : "דשבורד ארגון"}
            </Badge>
          )
        }
        meta={
          <>
            <span>
              {isAgencyDashboard
                ? (dashboard as any).agencies?.name
                : isOrganizationDashboard
                  ? `${orgAgencies.length} סוכנויות`
                  : [
                      (dashboard as any).clients?.name,
                      (dashboard as any).agencies?.name,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
            </span>
            <ReportDataFreshness
              lastSyncAt={dashboardLastSyncAt}
              syncProblem={dashboardSyncProblem}
              dataUpdatedAt={recordsUpdatedAt}
              isFetching={recordsFetching}
            />
          </>
        }
        actions={
          !isAgencyLikeDashboard && (
            <>
              {dashboard.client_id && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    navigate(
                      buildPath(
                        `/clients?clientId=${dashboard.client_id}&tab=report`,
                      ),
                    )
                  }
                >
                  <User className="h-4 w-4" />
                  כרטיס לקוח
                </Button>
              )}
              <AdAccountButtons links={adAccountLinks} />
              {currentTenantId && dashboardId && (
                <ShareDashboardDialog
                  dashboardId={dashboardId}
                  dashboardName={dashboard.name}
                  tenantId={currentTenantId}
                />
              )}
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleRefresh}
                disabled={isRefreshing}
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
                />
                {adsRangeSync.progressLabel ?? "רענון"}
              </Button>
            </>
          )
        }
        tabs={
          !isAgencyLikeDashboard &&
          availablePlatforms.length > 0 && (
            <Tabs
              value={platformFilter}
              onValueChange={(v) =>
                setPlatformFilter(v as DashboardPlatformFilter)
              }
            >
              <ResponsiveTabsList
                items={platformTabItems}
                value={platformFilter}
                onValueChange={(v) =>
                  setPlatformFilter(v as DashboardPlatformFilter)
                }
                mobileLabel="בחר פלטפורמה"
                className="w-auto h-9"
              />
            </Tabs>
          )
        }
        controls={
          <DashboardDateControls
            dateFilter={dateFilter}
            onDateFilterChange={setDateFilter}
            customDateRange={customDateRange}
            onCustomDateRangeChange={setCustomDateRange}
            agencyPicker={
              isOrganizationDashboard && (
                <Select
                  value={selectedOrgAgencyId}
                  onValueChange={setSelectedOrgAgencyId}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="בחר סוכנות" />
                  </SelectTrigger>
                  <SelectContent>
                    {orgAgencies.map((a: any) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            }
          >
            {!isAgencyLikeDashboard && showsPreviousToggle(platformFilter) && (
              <PreviousPeriodToggle
                on={comparePrevious}
                onChange={setComparePrevious}
                range={reportPreviousRange}
                loading={comparePrevious && previousTabLoading}
              />
            )}
          </DashboardDateControls>
        }
      />

      {adsCoverageGap && platformFilter !== "weekly" && (
        <p className="text-xs text-muted-foreground">
          נתוני הפרסום הזמינים מתחילים ב-
          {formatReportDate(adsCoverageGap.earliestAvailable)}, כך שהסכומים
          מוצגים מהתאריך הזה ואילך ולא מתחילת הטווח שנבחר.
        </p>
      )}

      {/* Agency / Organization Dashboard Content */}
      {isAgencyDashboard ? (
        <AgencyDashboardContent
          agencyId={dashboard.agency_id!}
          agencyName={(dashboard as any).agencies?.name || ""}
          dateFilter={dateFilter}
          customFrom={customFromStr}
          customTo={customToStr}
        />
      ) : isOrganizationDashboard ? (
        selectedOrgAgencyId ? (
          <AgencyDashboardContent
            key={selectedOrgAgencyId}
            agencyId={selectedOrgAgencyId}
            agencyName={
              orgAgencies.find((a: any) => a.id === selectedOrgAgencyId)
                ?.name || ""
            }
            dateFilter={dateFilter}
            customFrom={customFromStr}
            customTo={customToStr}
          />
        ) : (
          <Card className="p-8 text-center text-muted-foreground">
            לא נמצאו סוכנויות בארגון
          </Card>
        )
      ) : (
        <>
          {platformFilter === "continents" ? (
            <DashboardContinentsView
              platforms={continentsBy}
              facebook={{
                campaigns: facebookCampaignGroups,
                records: filteredRecords,
                tables,
                formatNumber,
                ...money.facebook,
              }}
              google={{
                campaigns: googleAdsSummary.campaigns,
                formatNumber,
                ...money.google,
              }}
            />
          ) : platformFilter === "weekly" ? (
            <WeeklyCampaignComparison
              records={weeklyRecords}
              currency={getCurrencySymbol(dashboardCurrency)}
              currencyOf={(source) =>
                getCurrencySymbol(currencyOfSource(currencies, source))
              }
              isLoading={weeklyRecordsPending}
              tables={tables}
              sourceModes={weeklySourceModesForTables(tables)}
            />
          ) : platformFilter === "woocommerce" ? (
            /* WooCommerce tab — client_id only (site may live on agency home tenant) */
            dashboard?.client_id ? (
              <WooCommerceDashboard
                clientId={dashboard.client_id}
                tenantId={currentTenantId || ""}
                dateFilter={dateFilter}
                customFrom={customFromStr}
                customTo={customToStr}
              />
            ) : null
          ) : platformFilter === "seo" ? (
            /* SEO tab: render full SEO report with Ahrefs + GSC + Analytics tabs.
               Pass clientId only — SeoReportTabs resolves the cross-tenant scope itself
               via useSeoScope, so shared-agency clients (e.g. YTS) load correctly
               regardless of which tenant the user opened the dashboard from.
               Must run BEFORE the tables.length===0 empty state — SEO clients may
               only have ahrefs_reports and no ads crm_tables. */
            dashboard?.client_id ? (
              <SeoReportTabs clientId={dashboard.client_id} />
            ) : null
          ) : recordsError && !allRecords ? (
            <Card>
              <CardContent
                className="flex items-center justify-between gap-4 p-6"
                role="alert"
              >
                <span>לא הצלחנו לטעון את נתוני הדוח. אפשר לנסות שוב.</span>
                <Button variant="outline" onClick={() => refetchRecords()}>
                  נסה שוב
                </Button>
              </CardContent>
            </Card>
          ) : recordsInitialLoad ? (
            <CarmenLoadingScreen
              variant="card"
              messages={[
                "{name} {מושכת|מושך} את נתוני הדוח…",
                "{מסכמת|מסכם} לפי טווח התאריכים…",
              ]}
            />
          ) : tables.length === 0 ? (
            <Card className="p-12 text-center">
              <h3 className="text-lg font-semibold mb-2">
                אין טבלאות משויכות ללקוח זה
              </h3>
              <p className="text-muted-foreground mb-4">
                צור טבלאות ושייך אותן ללקוח כדי לראות נתונים בדשבורד
              </p>
              <Button onClick={() => navigate(buildPath("/dynamic-tables"))}>
                עבור לניהול דוחות
              </Button>
            </Card>
          ) : platformFilter === "google_analytics" ? (
            /* Analytics tab: the same component as the share link, at the same days */
            <DashboardAnalyticsTab
              records={displayAllRecords}
              analyticsRecords={allAnalyticsRecords}
              settings={dashboard?.settings}
              // Spend in several currencies has no single cost per event.
              adsSpend={currencies.mixed ? 0 : globalAdsMetrics.spend}
              formatCurrency={formatCurrency}
              formatNumber={formatNumber}
              source={dashboardId ? { dashboardId } : null}
              dateFilter={dateFilter}
              customDateRange={customDateRange}
              analyticsTableIds={analyticsTableIds}
              reportMode={analyticsReportMode}
              dashboardId={dashboardId}
              editableDashboardId={dashboardId}
            />
          ) : (
            <>
              {platformFilter === "all" && (
                <GoalReportOverview
                  current={reportCurrent}
                  previous={comparePrevious ? reportPrevious : null}
                  currencies={currencies}
                  askCarmen
                />
              )}
              {/* Summary Cards - only show in All and Analytics tabs */}
              {platformFilter === "all" && hasSeveralGoals(dashboardGoals) && (
                <DashboardGoalOverview
                  summary={dashboardGoals}
                  sales={combinedSales}
                  leads={combinedLeads}
                  delivery={totalSummary}
                  platformLabel={(platform) => ({
                    ...PLATFORM_CONFIG[platform],
                    icon: getIntegrationIcon(platform),
                  })}
                  format={{ formatCurrency, formatNumber, formatUnitCost }}
                  currencies={currencies}
                  hasStore={store !== null}
                />
              )}
              {platformFilter === "all" && !hasSeveralGoals(dashboardGoals) && (
                <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 auto-rows-fr">
                  {(showAdsCards || showAnalyticsCards) && (
                    <ReportKpiCard
                      icon={Wallet}
                      label="הוצאה כוללת"
                      value={money.totalSpendText}
                    />
                  )}

                  {dashboardCampaignType === "ecommerce" ? (
                    <>
                      {showAdsCards && (
                        <ReportKpiCard
                          icon={Eye}
                          label="סה״כ חשיפות"
                          value={formatNumber(totalSummary.impressions)}
                        />
                      )}

                      {showAdsCards && (
                        <ReportKpiCard
                          icon={MousePointerClick}
                          label="סה״כ קליקים"
                          value={formatNumber(totalSummary.clicks)}
                        />
                      )}

                      {showAdsCards && combinedLeads.leads > 0 && (
                        <ReportKpiCard
                          icon={Users}
                          label="לידים"
                          value={formatNumber(combinedLeads.leads)}
                        />
                      )}

                      {showAdsCards && combinedLeads.leads > 0 && (
                        <ReportKpiCard
                          icon={Tag}
                          label="עלות לליד (CPL)"
                          value={money.leadCplText}
                        />
                      )}

                      {showRevenueCards && (
                        <ReportKpiCard
                          icon={Banknote}
                          label={
                            totalSummary.revenueWoo > 0
                              ? "סה״כ הכנסות (WooCommerce)"
                              : "סה״כ הכנסות"
                          }
                          value={formatCurrency(totalSummary.revenue)}
                          hint={
                            totalSummary.revenueWoo > 0 &&
                            totalSummary.revenueAnalytics > 0 ? (
                              <>
                                להשוואה · GA מדווח:{" "}
                                {formatCurrency(totalSummary.revenueAnalytics)}
                              </>
                            ) : undefined
                          }
                        />
                      )}

                      {showRevenueCards &&
                        (totalSummary.ordersWoo > 0 ||
                          totalSummary.analyticsPurchases > 0 ||
                          dashboardGoals.goals.ecommerce.purchases > 0) && (
                          <ReportKpiCard
                            icon={ShoppingBag}
                            label={
                              totalSummary.ordersWoo > 0
                                ? "רכישות (WooCommerce)"
                                : "רכישות (Analytics)"
                            }
                            value={formatNumber(
                              totalSummary.ordersWoo > 0
                                ? totalSummary.ordersWoo
                                : totalSummary.analyticsPurchases ||
                                    dashboardGoals.goals.ecommerce.purchases,
                            )}
                          />
                        )}

                      {showAnalyticsCards &&
                        totalSummary.analyticsAddToCart > 0 && (
                          <ReportKpiCard
                            icon={ShoppingCart}
                            label="הוספה לעגלה (ATC)"
                            value={formatNumber(
                              totalSummary.analyticsAddToCart,
                            )}
                          />
                        )}

                      {(platformFilter === "all" ||
                        platformFilter === "google_analytics" ||
                        platformFilter === "woocommerce") && (
                        <CombinedRoasCard
                          sales={combinedSales}
                          formatCurrency={formatCurrency}
                          money={money.salesMoney}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {showAdsCards && (
                        <ReportKpiCard
                          icon={Users}
                          label="לידים"
                          value={formatNumber(combinedLeads.leads)}
                        />
                      )}

                      {showAdsCards && (
                        <ReportKpiCard
                          icon={MousePointerClick}
                          label="קליקים"
                          value={formatNumber(totalSummary.clicks)}
                        />
                      )}

                      {showAdsCards && (
                        <ReportKpiCard
                          icon={Tag}
                          label="עלות לליד (CPL)"
                          value={money.leadCplText}
                        />
                      )}

                      {showAnalyticsCards && (
                        <ReportKpiCard
                          icon={Activity}
                          label="סשנים (Analytics)"
                          value={formatNumber(totalSummary.analyticsSessions)}
                        />
                      )}
                    </>
                  )}
                </div>
              )}

              {platformFilter === "facebook" && (
                <FacebookReportTab
                  campaigns={facebookCampaignGroups}
                  records={filteredRecords}
                  tables={tables}
                  previous={comparePrevious ? previousTabs.facebook : null}
                  formatCurrency={money.facebook.formatCurrency}
                  formatNumber={formatNumber}
                  formatUnitCost={money.facebook.formatUnitCost}
                  renderTables={(campaignTables) => (
                    <DashboardAdsLevels
                      platform="facebook"
                      records={displayAllRecords}
                      tables={tables}
                      level={adsLevel}
                      onLevelChange={setAdsLevel}
                      campaignTables={campaignTables}
                      adPreviewOf={(tableId) => ({ tableId })}
                    />
                  )}
                />
              )}

              {platformFilter === "google_ads" && (
                <GoogleAdsCampaignSection
                  summary={googleAdsSummary}
                  icon={getIntegrationIcon("google_ads")}
                  formatCurrency={money.google.formatCurrency}
                  formatNumber={formatNumber}
                  formatUnitCost={money.google.formatUnitCost}
                  woo={useGoogleWooOverlay ? googleWooAttribution : null}
                  previous={comparePrevious ? previousTabs.google : null}
                  renderTables={(campaignTables) => (
                    <DashboardAdsLevels
                      platform="google_ads"
                      records={displayAllRecords}
                      tables={tables}
                      level={adsLevel}
                      onLevelChange={setAdsLevel}
                      campaignTables={campaignTables}
                      adPreviewOf={(tableId) => ({ tableId })}
                    />
                  )}
                />
              )}

              {platformFilter !== "all" &&
                platformFilter !== "facebook" &&
                platformFilter !== "google_ads" &&
                platformRawData.fields.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>
                        {platformFilter === "google_ads"
                          ? "נתוני Google Ads"
                          : "נתוני Analytics"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              {platformRawData.fields.map((field: any) => (
                                <TableHead
                                  key={field.key}
                                  className="text-right whitespace-nowrap"
                                >
                                  {field.name}
                                </TableHead>
                              ))}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {platformRawData.records
                              .sort((a: any, b: any) => {
                                const dateA = a.data?.date || "";
                                const dateB = b.data?.date || "";
                                return dateB.localeCompare(dateA);
                              })
                              .map((record: any, i: number) => (
                                <TableRow key={record.id || i}>
                                  {platformRawData.fields.map((field: any) => {
                                    const val = record.data?.[field.key];
                                    let displayVal = val;
                                    if (val === null || val === undefined) {
                                      displayVal = "-";
                                    } else if (typeof val === "number") {
                                      if (["cpc", "cpm"].includes(field.key)) {
                                        displayVal = formatUnitCost(val);
                                      } else if (
                                        [
                                          "spend",
                                          "cost",
                                          "revenue",
                                          "purchase_value",
                                          "conversions_value",
                                          "conversion_value",
                                          "cpl",
                                          "cost_per_lead",
                                        ].includes(field.key)
                                      ) {
                                        displayVal = formatCurrencyAmount(
                                          val,
                                          currencyOfSource(
                                            currencies,
                                            platformFilter,
                                          ),
                                        );
                                      } else if (
                                        [
                                          "roas",
                                          "engagement_rate",
                                          "ctr",
                                        ].includes(field.key)
                                      ) {
                                        displayVal = val.toFixed(2);
                                      } else if (
                                        [
                                          "bounce_rate",
                                          "avg_session_duration",
                                          "pages_per_session",
                                          "events_per_session",
                                        ].includes(field.key)
                                      ) {
                                        displayVal = field.key.includes("rate")
                                          ? val.toFixed(1) + "%"
                                          : val.toFixed(1) + "s";
                                      } else {
                                        displayVal = formatNumber(val);
                                      }
                                    }
                                    return (
                                      <TableCell
                                        key={field.key}
                                        className="whitespace-nowrap"
                                      >
                                        {displayVal}
                                      </TableCell>
                                    );
                                  })}
                                </TableRow>
                              ))}
                            {platformRawData.records.length === 0 && (
                              <TableRow>
                                <TableCell
                                  colSpan={platformRawData.fields.length}
                                  className="text-center text-muted-foreground py-8"
                                >
                                  אין נתונים בטווח התאריכים הנבחר
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                )}

              {dashboardGoals.rows.length > 0 && platformFilter === "all" && (
                <DashboardPlatformBreakdown
                  summary={dashboardGoals}
                  sales={combinedSales}
                  leads={combinedLeads}
                  revenueSource={store?.source ?? null}
                  platformLabel={(platform) => ({
                    ...PLATFORM_CONFIG[platform],
                    icon: getIntegrationIcon(platform),
                  })}
                  format={{ formatCurrency, formatNumber, formatUnitCost }}
                  currencies={currencies}
                />
              )}

              {/* Analytics Source Breakdown */}
              {analyticsSourceBreakdown.length > 0 &&
                platformFilter === "all" && (
                  <Card>
                    <CardHeader>
                      <CardTitle>פירוט לפי מקור הגעה (Analytics)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="text-right">
                                מקור / מדיום
                              </TableHead>
                              <TableHead className="text-right">
                                סשנים
                              </TableHead>
                              <TableHead className="text-right">
                                משתמשים יחודיים
                              </TableHead>
                              {dashboardCampaignType === "ecommerce" && (
                                <>
                                  <TableHead className="text-right">
                                    הוספה לעגלה
                                  </TableHead>
                                  <TableHead className="text-right">
                                    רכישות
                                  </TableHead>
                                  <TableHead className="text-right">
                                    הכנסות
                                  </TableHead>
                                </>
                              )}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {analyticsSourceBreakdown.map((source) => {
                              return (
                                <TableRow key={source.name}>
                                  <TableCell className="font-medium">
                                    {source.name}
                                  </TableCell>
                                  <TableCell>
                                    {formatNumber(source.sessions)}
                                  </TableCell>
                                  <TableCell>
                                    {formatNumber(source.users)}
                                  </TableCell>
                                  {dashboardCampaignType === "ecommerce" && (
                                    <>
                                      <TableCell>
                                        {formatNumber(source.addToCart)}
                                      </TableCell>
                                      <TableCell>
                                        {formatNumber(source.purchases)}
                                      </TableCell>
                                      <TableCell>
                                        {formatCurrency(source.revenue)}
                                      </TableCell>
                                    </>
                                  )}
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                )}

              {/* Traffic Acquisition by Channel Group */}
              {channelGroupBreakdown.length > 0 && platformFilter === "all" && (
                <Card>
                  <CardHeader>
                    <CardTitle>טרפיק לפי ערוץ (Traffic Acquisition)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-right">
                              Channel Group
                            </TableHead>
                            <TableHead className="text-right">
                              Sessions
                            </TableHead>
                            <TableHead className="text-right">
                              Engaged Sessions
                            </TableHead>
                            <TableHead className="text-right">
                              Engagement Rate
                            </TableHead>
                            <TableHead className="text-right">
                              Avg. Engagement Time
                            </TableHead>
                            <TableHead className="text-right">
                              Events / Session
                            </TableHead>
                            <TableHead className="text-right">Users</TableHead>
                            {dashboardCampaignType === "ecommerce" && (
                              <>
                                <TableHead className="text-right">
                                  רכישות
                                </TableHead>
                                <TableHead className="text-right">
                                  הכנסות
                                </TableHead>
                              </>
                            )}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {channelGroupBreakdown.map((ch) => {
                            const mins = Math.floor(ch.avgDuration / 60);
                            const secs = Math.round(ch.avgDuration % 60);
                            return (
                              <TableRow key={ch.name}>
                                <TableCell className="font-medium">
                                  {ch.name}
                                </TableCell>
                                <TableCell>
                                  {formatNumber(ch.sessions)}
                                </TableCell>
                                <TableCell>
                                  {formatNumber(ch.engagedSessions)}
                                </TableCell>
                                <TableCell>
                                  {Number(ch.engagementRate).toFixed(1)}%
                                </TableCell>
                                <TableCell>
                                  {mins}:{secs.toString().padStart(2, "0")}
                                </TableCell>
                                <TableCell>
                                  {Number(ch.eventsPerSession).toFixed(2)}
                                </TableCell>
                                <TableCell>{formatNumber(ch.users)}</TableCell>
                                {dashboardCampaignType === "ecommerce" && (
                                  <>
                                    <TableCell>
                                      {formatNumber(ch.purchases)}
                                    </TableCell>
                                    <TableCell>
                                      {formatCurrency(ch.revenue)}
                                    </TableCell>
                                  </>
                                )}
                              </TableRow>
                            );
                          })}
                          {/* Totals row */}
                          {(() => {
                            const totals = channelGroupBreakdown.reduce(
                              (acc, ch) => ({
                                sessions: acc.sessions + ch.sessions,
                                engagedSessions:
                                  acc.engagedSessions + ch.engagedSessions,
                                users: acc.users + ch.users,
                                purchases: acc.purchases + ch.purchases,
                                revenue: acc.revenue + ch.revenue,
                              }),
                              {
                                sessions: 0,
                                engagedSessions: 0,
                                users: 0,
                                purchases: 0,
                                revenue: 0,
                              },
                            );
                            const totalRate =
                              totals.sessions > 0
                                ? (totals.engagedSessions / totals.sessions) *
                                  100
                                : 0;
                            return (
                              <TableRow className="bg-muted/50 font-bold border-t-2">
                                <TableCell>סה"כ</TableCell>
                                <TableCell>
                                  {formatNumber(totals.sessions)}
                                </TableCell>
                                <TableCell>
                                  {formatNumber(totals.engagedSessions)}
                                </TableCell>
                                <TableCell>{totalRate.toFixed(1)}%</TableCell>
                                <TableCell>-</TableCell>
                                <TableCell>-</TableCell>
                                <TableCell>
                                  {formatNumber(totals.users)}
                                </TableCell>
                                {dashboardCampaignType === "ecommerce" && (
                                  <>
                                    <TableCell>
                                      {formatNumber(totals.purchases)}
                                    </TableCell>
                                    <TableCell>
                                      {formatCurrency(totals.revenue)}
                                    </TableCell>
                                  </>
                                )}
                              </TableRow>
                            );
                          })()}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {dailyChartData.length > 1 && platformFilter === "all" && (
                <div className="grid gap-4 md:grid-cols-2">
                  {/* Revenue vs Spend */}
                  {dashboardCampaignType === "ecommerce" &&
                    (showAdsCards || showAnalyticsCards) && (
                      <Card>
                        <CardHeader>
                          <CardTitle>הכנסות מול הוצאות</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={300}>
                            <ComposedChart data={dailyChartData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="dateLabel" fontSize={12} />
                              <YAxis fontSize={12} />
                              <Tooltip
                                formatter={(v: number, _name, item) =>
                                  money.formatChartAmount(v, item.dataKey)
                                }
                              />
                              <Legend />
                              {showAnalyticsCards && (
                                <Area
                                  type="monotone"
                                  dataKey="revenue"
                                  name="הכנסות"
                                  fill="#22c55e"
                                  stroke="#16a34a"
                                  fillOpacity={0.3}
                                />
                              )}
                              {showAdsCards && money.spendBars()}
                            </ComposedChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                    )}

                  {/* Sessions */}
                  {showAnalyticsCards && (
                    <Card>
                      <CardHeader>
                        <CardTitle>סשנים יומיים</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart data={dailyChartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="dateLabel" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Line
                              type="monotone"
                              dataKey="sessions"
                              name="סשנים"
                              stroke="#f97316"
                              strokeWidth={2}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  )}

                  {/* Spend chart for ads-only view */}
                  {!dashboardCampaignType.includes("ecommerce") &&
                    showAdsCards && (
                      <Card>
                        <CardHeader>
                          <CardTitle>הוצאה יומית</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={dailyChartData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="dateLabel" fontSize={12} />
                              <YAxis fontSize={12} />
                              <Tooltip
                                formatter={(v: number, _name, item) =>
                                  money.formatChartAmount(v, item.dataKey)
                                }
                              />
                              {money.spendBars()}
                            </BarChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                    )}

                  {/* Leads chart for leads campaigns */}
                  {dashboardCampaignType === "leads" && showAdsCards && (
                    <Card>
                      <CardHeader>
                        <CardTitle>לידים יומיים</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={dailyChartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="dateLabel" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Bar dataKey="leads" name="לידים" fill="#22c55e" />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
