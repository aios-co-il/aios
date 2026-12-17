/** Leading playback deep-link line in stored or rendered summary markdown. */
export const SUMMARY_PLAYBACK_PREFIX_RE =
  /^\[▶ הקלטת הפגישה\]\([^)]*\)\s*\n\n?/;

export const SUMMARY_PLAYBACK_LINK_RE = /\]\([^)]*\/recordings\?recording=/;

/** Removes the in-app playback line; leaves body text unchanged. */
export function stripSummaryPlaybackMarkdown(summary: string): string {
  return summary.replace(SUMMARY_PLAYBACK_PREFIX_RE, "").trimStart();
}

export function summaryHasPlaybackMarkdown(summary: string): boolean {
  return (
    SUMMARY_PLAYBACK_PREFIX_RE.test(summary) ||
    SUMMARY_PLAYBACK_LINK_RE.test(summary)
  );
}
