// In-app playback links are composed on the frontend (`src/lib/summaryPlaybackMarkdown.ts`).
// These helpers are for unit tests and optional server prepend only; production save paths
// strip playback before DOCX, email, WhatsApp and public share payloads.
import { allowedAppOrigin } from "../google-oauth/app-origin.ts";
import {
  SUMMARY_PLAYBACK_LINK_RE,
  stripSummaryPlaybackMarkdown,
  summaryHasPlaybackMarkdown,
} from "./playback-strip.ts";

export { stripSummaryPlaybackMarkdown, summaryHasPlaybackMarkdown };

/** Deep link into the tenant recordings page (stable; playback resolves in-app). */
export function buildRecordingPlaybackAppLink(
  recordingId: string,
  tenantSlug: string | null | undefined,
  configuredAppUrl?: string | null,
): string | null {
  const slug = String(tenantSlug ?? "").trim();
  const id = String(recordingId ?? "").trim();
  if (!slug || !id) {
    return null;
  }
  const origin = allowedAppOrigin(configuredAppUrl ?? null)?.replace(/\/$/, "");
  if (!origin) {
    console.warn(
      "[meeting-summary] omitting playback link: APP_URL missing or not allowlisted",
    );
    return null;
  }
  return `${origin}/t/${encodeURIComponent(slug)}/recordings?recording=${encodeURIComponent(id)}`;
}

/** Prepends a playback line when the summary does not already carry one. */
export function summaryWithPlaybackLink(
  summary: string,
  playbackLink: string | null,
): string {
  if (!playbackLink || summaryHasPlaybackMarkdown(summary)) {
    return summary;
  }
  return `[▶ הקלטת הפגישה](${playbackLink})\n\n${summary.trimStart()}`;
}

/** Loads the tenant slug and returns summary text with a stable playback line. */
export async function summaryMdWithPlaybackForRecording(
  // deno-lint-ignore no-explicit-any
  admin: any,
  tenantId: string,
  recordingId: string,
  summary: string,
): Promise<string> {
  const { data: tenant } = await admin
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .maybeSingle();
  return summaryWithPlaybackLink(
    summary,
    buildRecordingPlaybackAppLink(
      recordingId,
      tenant?.slug,
      Deno.env.get("APP_URL"),
    ),
  );
}
