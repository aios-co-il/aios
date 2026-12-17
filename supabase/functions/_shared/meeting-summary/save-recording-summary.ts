// Writes summary fields on zoom_recordings (summary first, extras in a follow-up update).
import { summaryExtrasForRecording } from "./extras.ts";
import type { SummaryExtras } from "./extras-parse.ts";

export interface PersistRecordingSummaryInput {
  tenantId: string;
  recordingId: string;
  /** Stored on `summary_md` (may include playback link). */
  summary: string;
  /** Text passed to extras derivation when it must omit playback markup. */
  extrasFromSummary?: string;
  fileUrl: string;
  model?: string | null;
  extras?: SummaryExtras | null;
}

export async function persistRecordingSummary(
  // deno-lint-ignore no-explicit-any
  admin: any,
  input: PersistRecordingSummaryInput,
): Promise<void> {
  const {
    tenantId,
    recordingId,
    summary,
    fileUrl,
    model,
    extras: knownExtras,
    extrasFromSummary,
  } = input;
  const extrasSource = extrasFromSummary ?? summary;

  const patchRecording = async (
    extras: SummaryExtras | null | undefined,
    fields: "full" | "extras_only",
  ) => {
    // deno-lint-ignore no-explicit-any
    const patch: Record<string, unknown> = {};
    if (fields === "full") {
      patch.summary_file_url = fileUrl;
      patch.summary_md = summary;
      patch.summary_model = model ?? null;
      patch.summary_generated_at = new Date().toISOString();
      patch.summary_short = extras?.short ?? null;
      patch.summary_tasks = extras?.tasks ?? null;
    } else {
      patch.summary_short = extras?.short ?? null;
      patch.summary_tasks = extras?.tasks ?? null;
    }
    const { error } = await admin
      .from("zoom_recordings")
      // deno-lint-ignore no-explicit-any
      .update(patch as any)
      .eq("tenant_id", tenantId)
      .eq("id", recordingId);
    if (error) {
      throw error;
    }
  };

  if (knownExtras !== undefined) {
    await patchRecording(knownExtras, "full");
    return;
  }
  await patchRecording(null, "full");
  const derived = await summaryExtrasForRecording(
    admin,
    tenantId,
    recordingId,
    extrasSource,
  );
  if (derived) {
    await patchRecording(derived, "extras_only");
  }
}
