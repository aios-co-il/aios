/** An Ahrefs report row as far as tracked keywords are concerned. */
interface TrackedReport {
  report_data?: unknown;
}

/**
 * Tracked phrases from the first report that has any, deduplicated
 * case-insensitively (the first spelling wins).
 */
export function trackedKeywordNames(
  validReports: Array<TrackedReport>,
): Array<string> {
  for (const report of validReports) {
    const reportData = (report?.report_data || {}) as {
      tracked_keywords?: unknown;
    };
    const tracked: Array<unknown> = Array.isArray(reportData.tracked_keywords)
      ? reportData.tracked_keywords
      : [];
    const names = tracked.map((entry) => keywordText(entry)).filter(Boolean);
    if (names.length > 0) {
      return Array.from(new Set(names.map((name) => name.toLowerCase())))
        .map(
          (lower) => names.find((name) => name.toLowerCase() === lower) ?? "",
        )
        .filter(Boolean);
    }
  }
  return [];
}

/** The keyword text of one tracked entry (an object with keyword, or a string). */
function keywordText(entry: unknown): string {
  const keyword = (entry as { keyword?: unknown } | null)?.keyword;
  return String(keyword || entry || "").trim();
}
