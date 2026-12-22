// Writes a summary on its zoom_recordings row: the summary first, the short version and tasks after.
import { summaryExtrasForRecording } from "./extras.ts";
import type { SummaryExtras } from "./extras-parse.ts";
import { stripSummaryPlaybackMarkdown } from "./playback-strip.ts";

export interface PersistRecordingSummaryInput {
  tenantId: string;
  recordingId: string;
  summary: string;
  fileUrl: string;
  model?: string | null;
  /** Short version and tasks the writer already made; null skips them, unset derives them. */
  extras?: SummaryExtras | null;
}

/**
 * Saves the summary, then its extras. The summary is saved before the extras model runs, so a slow
 * or failed extras call never loses it; only a failed summary write throws.
 */
export async function persistRecordingSummary(
  // deno-lint-ignore no-explicit-any
  admin: any,
  input: PersistRecordingSummaryInput,
): Promise<void> {
  const { tenantId, recordingId, extras: knownExtras } = input;
  const updateRecording = (patch: Record<string, unknown>) =>
    admin
      .from("zoom_recordings")
      .update(patch)
      .eq("tenant_id", tenantId)
      .eq("id", recordingId);

  const generatedAt = new Date().toISOString();
  const { error } = await updateRecording({
    summary_file_url: input.fileUrl,
    summary_md: stripSummaryPlaybackMarkdown(input.summary),
    summary_model: input.model ?? null,
    summary_generated_at: generatedAt,
    ...extrasColumns(knownExtras ?? null),
  });
  if (error) {
    throw new Error(error.message);
  }
  if (knownExtras !== undefined) {
    return;
  }

  const derived = await summaryExtrasForRecording(
    admin,
    tenantId,
    recordingId,
    input.summary,
  );
  if (!derived) {
    return;
  }
  // Only onto the summary they were derived from: a newer one may have been saved meanwhile.
  const { error: extrasError } = await updateRecording(
    extrasColumns(derived),
  ).eq("summary_generated_at", generatedAt);
  if (extrasError) {
    console.error("[meeting-summary] saving the short version failed", {
      tenantId,
      recordingId,
      error: extrasError.message,
    });
  }
}

/** The extras columns; the short version never carries the in-app playback link. */
function extrasColumns(extras: SummaryExtras | null): Record<string, unknown> {
  return {
    summary_short: extras?.short
      ? stripSummaryPlaybackMarkdown(extras.short)
      : null,
    summary_tasks: extras?.tasks ?? null,
  };
}
