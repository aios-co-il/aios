import { useMemo } from "react";
import type { SeoMonthlyWork } from "@/lib/seoMonthlyWork";
import { buildMonthlySnapshot } from "./buildMonthlySnapshot";
import { collectRecentLinks } from "./collectRecentLinks";
import { SHARE_ORIGIN, type SeoMonthStatus } from "./monthlyWorkTypes";
import { upsertMonthlyShare } from "./upsertMonthlyShare";
import type { MonthlyReportData } from "./useMonthlyReportData";

/** Inputs of the report snapshot and its public share. */
export interface MonthlyShareInput {
  data: MonthlyReportData;
  clientId: string;
  tenantId: string;
  userId?: string;
  selectedMonth: string;
  status: SeoMonthStatus;
  work: SeoMonthlyWork;
}

/**
 * Live snapshot of the month's report (unsaved edits included), its share
 * URL, and a publish function that freezes a snapshot into the share.
 */
export function useMonthlyShare(input: MonthlyShareInput) {
  const { data, selectedMonth, status, work } = input;
  const { priorMonthsWork, existingShare } = data;
  const recentLinks = useMemo(
    () => collectRecentLinks(work.links, selectedMonth, priorMonthsWork),
    [work.links, priorMonthsWork, selectedMonth],
  );
  const snapshot = useMemo(
    () =>
      buildMonthlySnapshot({ data, selectedMonth, status, work, recentLinks }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same inputs as before the split
    [
      data.client?.name,
      data.reportDomain,
      selectedMonth,
      status,
      work,
      data.latestReportData,
      data.gsc.current,
      data.gsc.prev,
      data.gsc.baseline,
      data.gsc.baselineMonth,
      recentLinks,
      data.forceRelevant,
      data.forceIrrelevant,
    ],
  );
  const shareUrl =
    existingShare?.share_token && existingShare.is_active
      ? `${SHARE_ORIGIN}/shared/seo-monthly/${existingShare.share_token}`
      : null;

  /** Publishes the given (or current) work as the month's public share. */
  async function upsertShare(overrides?: {
    work?: SeoMonthlyWork;
  }): Promise<string> {
    if (!input.tenantId || !input.userId) {
      throw new Error("חסר משתמש או טננט");
    }
    const workForShare = overrides?.work ?? work;
    // Rebuild recent links from the work we're publishing so the public deck matches.
    const links = collectRecentLinks(
      workForShare.links,
      selectedMonth,
      priorMonthsWork,
    );
    return upsertMonthlyShare({
      tenantId: input.tenantId,
      userId: input.userId,
      clientId: input.clientId,
      month: selectedMonth,
      client: data.client,
      existingShare,
      snapshot: buildMonthlySnapshot({
        data,
        selectedMonth,
        status,
        work: workForShare,
        recentLinks: links,
      }),
    });
  }
  return { snapshot, shareUrl, upsertShare };
}
