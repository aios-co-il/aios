import { useMemo, useState } from "react";
import { normalizeDomain, pickPreferredDomain } from "./normalizeDomain";
import type { AhrefsReportRow, SeoReportClient } from "./seoReportTypes";

/**
 * Tracks which of the client's report domains is shown. Picks the domain that
 * matches the client's website (else the first) whenever the client or its
 * reports change, and returns the latest report for that domain.
 */
export function useSeoReportDomain(
  selectedClient: string,
  reports: Array<AhrefsReportRow>,
  clients: Array<SeoReportClient>,
) {
  const [selectedDomain, setSelectedDomain] = useState<string>("");

  const availableDomains = useMemo(() => {
    const set = new Set<string>();
    reports.forEach((r) => {
      if (r.domain) {
        set.add(r.domain);
      }
    });
    return Array.from(set);
  }, [reports]);

  const selectedClientObj = clients.find((c) => c.id === selectedClient);
  const clientPreferredDomain = normalizeDomain(selectedClientObj?.website);

  // Runs during render on purpose, as the dialog always has.
  useMemo(() => {
    if (!selectedClient || availableDomains.length === 0) {
      if (selectedDomain) {
        setSelectedDomain("");
      }
      return;
    }
    if (selectedDomain && availableDomains.includes(selectedDomain)) {
      return;
    }
    setSelectedDomain(
      pickPreferredDomain(availableDomains, clientPreferredDomain),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClient, availableDomains.join("|"), clientPreferredDomain]);

  const latestReport = useMemo(() => {
    if (!reports.length) {
      return null;
    }
    if (selectedDomain) {
      return reports.find((r) => r.domain === selectedDomain) || reports[0];
    }
    return reports[0];
  }, [reports, selectedDomain]);

  return {
    selectedClientObj,
    clientPreferredDomain,
    availableDomains,
    selectedDomain,
    setSelectedDomain,
    latestReport,
  };
}
