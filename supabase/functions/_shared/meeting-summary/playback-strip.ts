/** Playback deep-link line in stored or rendered summary markdown. */
export const SUMMARY_PLAYBACK_PREFIX_RE =
  /^\[▶ הקלטת הפגישה\]\([^)]*\)\s*\n\n?/;

/** Markdown link line pointing at the in-app recordings player (anywhere in text). */
export const SUMMARY_PLAYBACK_LINE_RE =
  /\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*\n?\n?/g;

const SUMMARY_PLAYBACK_LINK_ONLY =
  /\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*/g;

const SUMMARY_PLAYBACK_LIST_LINE =
  /^(\s*)[-*]\s+\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*$/;

export const SUMMARY_PLAYBACK_LINK_RE = /\]\([^)]*\/recordings\?recording=/;

function isEmptyListLine(line: string): boolean {
  const bullet = line.match(/^(\s*)[-*]\s*(.*)$/);
  if (!bullet) {
    return false;
  }
  return bullet[2].trim() === "";
}

function stripPlaybackFromLine(line: string): string | null {
  if (SUMMARY_PLAYBACK_LIST_LINE.test(line)) {
    return null;
  }
  const stripped = line.replace(SUMMARY_PLAYBACK_LINK_ONLY, "");
  // Only a bullet that the removal emptied goes; the writer's own "-" lines stay.
  return stripped !== line && isEmptyListLine(stripped) ? null : stripped;
}

/** Removes every in-app playback line and drops bullets that only held playback. */
export function stripSummaryPlaybackMarkdown(summary: string): string {
  const lines = summary.split("\n");
  const kept = lines
    .map((line) => stripPlaybackFromLine(line))
    .filter((line): line is string => line !== null);
  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function summaryHasPlaybackMarkdown(summary: string): boolean {
  return (
    SUMMARY_PLAYBACK_PREFIX_RE.test(summary) ||
    SUMMARY_PLAYBACK_LINK_RE.test(summary)
  );
}
