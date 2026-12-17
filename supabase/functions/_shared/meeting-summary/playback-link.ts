import { appLinkOrigin } from "../google-oauth/app-origin.ts";

const PLAYBACK_MARKDOWN_RE = /\]\([^)]*\/recordings\?recording=/;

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
  const origin = appLinkOrigin(configuredAppUrl ?? null).replace(/\/$/, "");
  return `${origin}/t/${encodeURIComponent(slug)}/recordings?recording=${encodeURIComponent(id)}`;
}

/** Prepends a playback line when the summary does not already carry one. */
export function summaryWithPlaybackLink(
  summary: string,
  playbackLink: string | null,
): string {
  if (!playbackLink || PLAYBACK_MARKDOWN_RE.test(summary)) {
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
