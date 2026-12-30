// Loads meeting extras for a saved summary (short + tasks).
import { jerusalemYmd } from "../calendarTimeZone.ts";
import { resolveOpenAIKey } from "../openai/resolve-key.ts";
import { ownKeySettings, savedKey } from "../org-keys/key-settings.ts";
import type { DbClient } from "../supabase-clients.ts";
import { buildExtrasFromSummaryMarkdown } from "./extras-markdown.ts";
import { deriveSummaryExtrasWithFallback } from "./extras-derive.ts";
import type { SummaryExtras } from "./extras-parse.ts";

export type { SummaryExtras, SummaryTask } from "./extras-parse.ts";
export { SUMMARY_EXTRAS_SYSTEM_PROMPT } from "./extras-prompt.ts";
export {
  deriveSummaryExtras,
  deriveSummaryExtrasWithFallback,
} from "./extras-derive.ts";
export {
  meetingSummaryExtrasModel,
  type SummaryExtrasInput,
} from "./extras-model.ts";

/**
 * The short version and tasks of a recording's summary, or null when they
 * could not be made. A failure is logged and the full summary is still saved,
 * since the summary itself is the part a person cannot redo by hand.
 */
export async function summaryExtrasForRecording(
  admin: DbClient,
  tenantId: string,
  recordingId: string,
  summary: string,
  aiosKey: () => Promise<string | null> = resolveOpenAIKey,
): Promise<SummaryExtras | null> {
  try {
    const own = await ownKeySettings(admin, tenantId);
    const apiKey = own ? savedKey(own, "openai_api_key") : await aiosKey();
    if (!apiKey) {
      console.error("[meeting-summary-extras] no OpenAI key", {
        ownKeys: own !== null,
        tenantId,
        recordingId,
      });
      return buildExtrasFromSummaryMarkdown(summary);
    }
    const { data: recording, error } = await admin
      .from("zoom_recordings")
      .select("start_time")
      .eq("tenant_id", tenantId)
      .eq("id", recordingId)
      .maybeSingle();
    if (error) {
      console.error("[meeting-summary-extras] meeting date lookup failed", {
        tenantId,
        recordingId,
        error: error.message,
      });
    }
    return await deriveSummaryExtrasWithFallback({
      apiKey,
      tenantId,
      summary,
      recordingId,
      meetingDate:
        typeof recording?.start_time === "string"
          ? jerusalemYmd(new Date(recording.start_time))
          : null,
    });
  } catch (err) {
    console.error("[meeting-summary-extras] summary extras failed", {
      tenantId,
      recordingId,
      error: err instanceof Error ? err.message : String(err),
    });
    return buildExtrasFromSummaryMarkdown(summary);
  }
}
