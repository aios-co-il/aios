/** Shared with edge `playback-strip.ts` — keep regex in sync. */
const PLAYBACK_PREFIX = /^\[▶ הקלטת הפגישה\]\([^)]*\)\s*\n\n?/;

export function stripPlaybackFromSummary(summary: string): string {
  return summary.replace(PLAYBACK_PREFIX, "").trimStart();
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
  const link = `${window.location.origin}/t/${encodeURIComponent(slug)}/recordings?recording=${encodeURIComponent(id)}`;
  if (PLAYBACK_PREFIX.test(summary) || body !== summary.trimStart()) {
    return `[▶ הקלטת הפגישה](${link})\n\n${body}`;
  }
  return `[▶ הקלטת הפגישה](${link})\n\n${body}`;
}
