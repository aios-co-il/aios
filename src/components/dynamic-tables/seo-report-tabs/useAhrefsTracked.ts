import { useMemo } from "react";
import { useAhrefsReports } from "@/hooks/useAhrefsReports";
import { ahrefsPositionsFromReports } from "@/lib/gscPosition";
import {
  filterSeoReportsByDomain,
  sortSeoReportsByRecency,
} from "@/lib/seoDomain";
import { filterValidSeoReports } from "../seo/reportValidity";
import { trackedKeywordNames } from "./trackedKeywords";

/**
 * Tracked phrases and their Ahrefs positions from the client's own-domain
 * reports, shared by the Search Console views.
 */
export function useAhrefsTracked(
  clientId: string,
  tenantIds: Array<string>,
  expectedDomain: string,
) {
  const { data: ahrefsReports } = useAhrefsReports({
    clientId,
    tenantIds,
    domain: expectedDomain || undefined,
    limit: 12,
  });

  const ownDomainReports = useMemo(
    () => filterSeoReportsByDomain(ahrefsReports || [], expectedDomain),
    [ahrefsReports, expectedDomain],
  );

  const trackedKeywords = useMemo(
    () => trackedKeywordNames(filterValidSeoReports(ownDomainReports)),
    [ownDomainReports],
  );

  const trackedPositions = useMemo(() => {
    const map = ahrefsPositionsFromReports(
      sortSeoReportsByRecency(ownDomainReports),
    );
    return Object.fromEntries(map);
  }, [ownDomainReports]);

  return { trackedKeywords, trackedPositions };
}
