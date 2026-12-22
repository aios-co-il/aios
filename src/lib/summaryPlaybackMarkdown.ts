/** Shared with edge `playback-strip.ts` — keep playback line regex in sync. */
const PLAYBACK_LINK_ONLY =
  /\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*/g;

const PLAYBACK_LIST_LINE =
  /^(\s*)[-*]\s+\[▶ הקלטת הפגישה\]\([^)\s]*\/recordings\?recording=[^)\s]*\)\s*$/;

const PLAYBACK_PREFIX = /^\[▶ הקלטת הפגישה\]\([^)]*\)\s*\n\n?/;

function encodePlaybackUrlPath(url: string): string {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29");
}

function isEmptyListLine(line: string): boolean {
  const bullet = line.match(/^(\s*)[-*]\s*(.*)$/);
  return Boolean(bullet && bullet[2].trim() === "");
}

function stripPlaybackFromLine(line: string): string | null {
  if (PLAYBACK_LIST_LINE.test(line)) {
    return null;
  }
  const stripped = line.replace(PLAYBACK_LINK_ONLY, "");
  // Only a bullet that the removal emptied goes; the writer's own "-" lines stay.
  return stripped !== line && isEmptyListLine(stripped) ? null : stripped;
}

export function stripPlaybackFromSummary(summary: string): string {
  const kept = summary
    .split("\n")
    .map((line) => stripPlaybackFromLine(line))
    .filter((line): line is string => line !== null);
  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** In-app-only playback line (members see it; outbound copies use stripped text). */
export function withInAppPlaybackMarkdown(
  summary: string,
  recordingId: string,
  tenantSlug: string | null | undefined,
): string {
  const body = stripPlaybackFromSummary(summary);
  const slug = String(tenantSlug ?? "").trim();
  const id = String(recordingId ?? "").trim();
  if (!slug || !id) {
    return body;
  }
  const link = encodePlaybackUrlPath(
    `${window.location.origin}/t/${encodeURIComponent(slug)}/recordings?recording=${encodeURIComponent(id)}`,
  );
  if (PLAYBACK_PREFIX.test(summary) || body !== summary.trimStart()) {
    return `[▶ הקלטת הפגישה](${link})\n\n${body}`;
  }
  return `[▶ הקלטת הפגישה](${link})\n\n${body}`;
}
