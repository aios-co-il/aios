import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAhrefsReports } from "@/hooks/useAhrefsReports";
import { useSeoScope } from "@/hooks/useSeoScope";
import { useSeoMonthlyGsc } from "@/hooks/useSeoMonthlyGsc";
import { useSeoKeywordRelevance } from "@/hooks/useSeoKeywordRelevance";
import { filterValidSeoReports } from "@/components/dynamic-tables/seo/reportValidity";
import {
  filterSeoReportsByDomain,
  normalizeSeoDomain,
  resolveSeoLinkedGscSiteUrl,
} from "@/lib/seoDomain";
import {
  fetchMonthlyClient,
  fetchMonthlyShare,
  fetchMonthlyWork,
  fetchPriorMonthsWork,
  fetchWorkMonths,
} from "./fetchMonthlyWork";

/**
 * Everything the month's report reads: client, saved work log, Ahrefs and
 * Search Console data of the client's own domain, earlier months' links and
 * the public share. SEO data may live in a sibling tenant (shared agency).
 */
export function useMonthlyReportData(
  clientId: string,
  tenantId: string,
  selectedMonth: string,
) {
  const { data: client } = useQuery({
    queryKey: ["client-for-seo-monthly-share", clientId],
    queryFn: () => fetchMonthlyClient(clientId),
    enabled: !!clientId,
  });
  const work = useQuery({
    queryKey: ["seo-monthly-work", clientId, selectedMonth],
    queryFn: () => fetchMonthlyWork(clientId, selectedMonth),
    enabled: !!clientId && !!selectedMonth,
  });
  const { data: seoScope } = useSeoScope(clientId);
  const accessibleTenantIds = seoScope?.accessibleTenantIds?.length
    ? seoScope.accessibleTenantIds
    : tenantId
      ? [tenantId]
      : [];
  const { data: ahrefsReports } = useAhrefsReports({
    clientId,
    limit: 20,
    tenantIds: accessibleTenantIds,
  });
  /** The one domain this client's SEO data may come from. */
  const expectedDomain =
    seoScope?.expectedDomain || normalizeSeoDomain(client?.website);
  // Reports for another site are dropped before anything is read from them.
  const ownDomainReports = useMemo(
    () =>
      filterValidSeoReports(
        filterSeoReportsByDomain(ahrefsReports || [], expectedDomain),
      ),
    [ahrefsReports, expectedDomain],
  );
  const latestReportData = useMemo(
    () =>
      (ownDomainReports[0]?.report_data as
        Record<string, unknown> | undefined) || null,
    [ownDomainReports],
  );
  const reportDomain: string | undefined = useMemo(
    () =>
      (ownDomainReports[0] as { domain?: string } | undefined)?.domain ||
      client?.website ||
      expectedDomain ||
      undefined,
    [ownDomainReports, client?.website, expectedDomain],
  );
  const relevance = useSeoKeywordRelevance(clientId);
  const { data: monthsWithWork } = useQuery({
    queryKey: ["seo-monthly-months", clientId],
    queryFn: () => fetchWorkMonths(clientId),
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
  });
  const { data: priorMonthsWork } = useQuery({
    queryKey: ["seo-monthly-recent-links", clientId, selectedMonth],
    queryFn: () => fetchPriorMonthsWork(clientId, selectedMonth),
    enabled: !!clientId && !!selectedMonth,
    staleTime: 60 * 1000,
  });
  // A linked property for a different site is dropped.
  const savedSiteUrl =
    resolveSeoLinkedGscSiteUrl({
      integrationSettings: (seoScope?.seoTable?.integration_settings ||
        {}) as Record<string, unknown>,
      clientGscSiteUrl: seoScope?.clientGscSiteUrl,
      expectedDomain,
    }) || undefined;
  const gsc = useSeoMonthlyGsc({
    clientId,
    tenantIds: accessibleTenantIds,
    month: selectedMonth,
    campaignStartMonth: monthsWithWork?.[0] ?? null,
    savedSiteUrl,
    domain: reportDomain,
    expectedDomain,
  });
  const { data: existingShare } = useQuery({
    queryKey: ["seo-monthly-share", clientId, selectedMonth],
    queryFn: () => fetchMonthlyShare(clientId, selectedMonth),
    enabled: !!clientId && !!selectedMonth,
  });
  return {
    client,
    row: work.data,
    isLoading: work.isLoading,
    isFetching: work.isFetching,
    latestReportData,
    reportDomain,
    forceRelevant: relevance.forceRelevant,
    forceIrrelevant: relevance.forceIrrelevant,
    priorMonthsWork,
    gsc,
    existingShare,
  };
}

/** What the monthly report reads. */
export type MonthlyReportData = ReturnType<typeof useMonthlyReportData>;
