import type {
  GscDateRange,
  GscKeywordData,
  GscLangFilter,
  GscMultiPeriodData,
  GscResolvedFallback,
} from "./gscTypes";

/** Props of the Google Search Console card. */
export interface GscIntegrationProps {
  tenantId: string;
  /**
   * Optional set of all tenant_ids reachable for this client via shared
   * agencies. When provided, GSC integration lookup spans the full set so
   * connections created in a sibling tenant still resolve. RLS still applies.
   */
  tenantIds?: Array<string>;
  clientId: string;
  domain?: string;
  keywords?: Array<string>;
  onDataLoaded?: (data: Array<GscKeywordData>) => void;
  /** When set (and hideTable=true), fetches 4 historical periods (current, prevMonth, 3m ago, 1y ago) in parallel. */
  onMultiPeriodLoaded?: (data: GscMultiPeriodData) => void;
  /** Called whenever a GSC site is selected/auto-linked, so callers can persist it on their own entity. */
  onSiteSelected?: (siteUrl: string) => void;
  /** GSC OAuth connection explicitly selected for this report. */
  selectedIntegrationId?: string;
  /** Called when the report should use a different GSC OAuth connection. */
  onIntegrationSelected?: (integrationId: string) => void;
  /** Show the account selector inside this card (default true). */
  showIntegrationSelector?: boolean;
  /** When true, hides the raw queries table — data is still fetched and passed via onDataLoaded */
  hideTable?: boolean;
  /** Date range to fetch from GSC (default 28d) */
  dateRange?: GscDateRange;
  /** Show the in-card date range selector (default true). Set false when controlled externally. */
  showDateRangeSelector?: boolean;
  /** Called when the user changes the date range from the in-card selector */
  onDateRangeChange?: (range: GscDateRange) => void;
  /** Site URL persisted at the report/table level (source of truth — survives shared integrations & RLS). */
  initialSiteUrl?: string;
  /** Language filter persisted at the report/table level. */
  initialLangFilter?: GscLangFilter;
  /** Called whenever the language filter changes — parent persists to DB. */
  onLangFilterChange?: (lang: GscLangFilter) => void;
  /**
   * Tenant-wide fallback when the current user has no personal/shared GSC
   * integration. Resolved server-side by `resolve-seo-gsc-integration` and
   * used only when `useUserIntegrations` returns nothing. fetch-gsc-data runs
   * with service-role so this works without exposing tokens.
   */
  resolvedFallback?: GscResolvedFallback | null;
  /** Tracked phrases used to decide which ranks belong in Top 20. */
  trackedKeywords?: Array<string>;
  /** Ahrefs ranks stored on the SEO reports. */
  trackedAhrefsPositions?: Record<string, number>;
  /** Client id for the same manual relevance marks as the Top 20 tab. */
  relevancePersistKey?: string;
}
