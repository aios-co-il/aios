/** Playback deep-link line in stored or rendered summary markdown. */
export const SUMMARY_PLAYBACK_PREFIX_RE =
  /^\[▶ הקלטת הפגישה\]\([^)]*\)\s*\n\n?/;

/** Markdown link line pointing at the in-app recordings player (anywhere in text). */
export const SUMMARY_PLAYBACK_LINE_RE =
  /\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*\n?\n?/g;

export const SUMMARY_PLAYBACK_LINK_RE = /\]\([^)]*\/recordings\?recording=/;

/** Removes every in-app playback line; leaves body text unchanged. */
export function stripSummaryPlaybackMarkdown(summary: string): string {
  return summary.replace(SUMMARY_PLAYBACK_LINE_RE, "").trim();
}

export function summaryHasPlaybackMarkdown(summary: string): boolean {
  return (
    SUMMARY_PLAYBACK_PREFIX_RE.test(summary) ||
    SUMMARY_PLAYBACK_LINK_RE.test(summary)
  );
}
