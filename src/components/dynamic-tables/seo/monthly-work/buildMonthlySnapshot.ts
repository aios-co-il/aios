import type { SeoMonthlyWork } from "@/lib/seoMonthlyWork";
import {
  buildSeoMonthlyShareSnapshot,
  type SeoMonthlyShareSnapshot,
  type SeoShareRecentLink,
} from "@/lib/seoMonthlyShareSnapshot";
import type { MonthlyReportData } from "./useMonthlyReportData";
import type { SeoMonthStatus } from "./monthlyWorkTypes";

/** Inputs of the report snapshot beyond the loaded data. */
export interface MonthlySnapshotInput {
  data: MonthlyReportData;
  selectedMonth: string;
  status: SeoMonthStatus;
  work: SeoMonthlyWork;
  recentLinks: Array<SeoShareRecentLink>;
}

/** The report snapshot shown in the app, the PDF and the public share. */
export function buildMonthlySnapshot({
  data,
  selectedMonth,
  status,
  work,
  recentLinks,
}: MonthlySnapshotInput): SeoMonthlyShareSnapshot {
  return buildSeoMonthlyShareSnapshot({
    clientName: data.client?.name || "לקוח",
    domain: data.reportDomain,
    month: selectedMonth,
    status,
    work,
    reportData: data.latestReportData,
    gsc: {
      current: data.gsc.current,
      prev: data.gsc.prev,
      baseline: data.gsc.baseline,
      baselineMonth: data.gsc.baselineMonth,
    },
    recentLinks,
    relevance: {
      forceRelevant: data.forceRelevant,
      forceIrrelevant: data.forceIrrelevant,
    },
  });
}
