// Writes a meeting summary from a transcript (aios#1769): the tenant's
// OpenRouter model, then the platform OpenAI model, then the chunked
// gpt-4o-mini path as the last resort.
import {
  meetingSummaryModel,
  summarizeWithOpenRouter,
} from "../meeting-summary-openrouter.ts";
import { summarizeChunked, type SummaryInput } from "./chunked-summary.ts";
import { compactTranscript } from "./compact-transcript.ts";
import { openAISummaryModel, summarizeWithOpenAI } from "./openai.ts";

export { AiHttpError } from "./chunked-summary.ts";

export interface MeetingSummaryKeys {
  openaiKey: string;
  /** `openaiKey` is the org's own, and AIOS's never stands in. */
  ownKeys: boolean;
  /** The tenant's OpenRouter key, or "" when the tenant has none. */
  openRouterKey: string;
  tenantId: string;
}

export interface MeetingSummary {
  markdown: string;
  /** The model that wrote it, saved on the recording (aios#1769). */
  model: string;
}

/** The last-resort model, used only when the stronger models both fail. */
export const FALLBACK_SUMMARY_MODEL = "gpt-4o-mini";

/**
 * The summary from the tenant's OpenRouter model when it has a key; otherwise,
 * or when that call fails, from the platform OpenAI summary model (aios#1769);
 * and only when that fails too, from the chunked gpt-4o-mini path.
 */
export async function generateMeetingSummary(
  keys: MeetingSummaryKeys,
  transcript: string,
  recordingInfo: string,
  focusPrompt: string,
): Promise<MeetingSummary> {
  // Recall stores a word per line; rebuilt turns halve the tokens (AIO-582).
  transcript = compactTranscript(transcript);
  const input = {
    tenantId: keys.tenantId,
    transcript,
    recordingInfo,
    focusPrompt,
  };
  if (keys.openRouterKey) {
    try {
      const markdown = await summarizeWithOpenRouter({
        ...input,
        apiKey: keys.openRouterKey,
      });
      return { markdown, model: meetingSummaryModel() };
    } catch (err) {
      console.error(
        "[meeting-summary] OpenRouter summary failed; using OpenAI",
        err instanceof Error ? err.message : err,
      );
    }
  }
  // The strong model runs on the platform key, or on the key of an org that pays for itself.
  const platformKey = keys.ownKeys
    ? keys.openaiKey
    : (Deno.env.get("OPENAI_API_KEY") ?? "");
  if (!platformKey) {
    console.warn(
      `[meeting-summary] no platform OPENAI_API_KEY; using ${FALLBACK_SUMMARY_MODEL}`,
    );
  }
  try {
    if (platformKey) {
      return await summarizeOnOpenAI(platformKey, input);
    }
  } catch (err) {
    console.error(
      `[meeting-summary] OpenAI summary failed; using ${FALLBACK_SUMMARY_MODEL}`,
      err instanceof Error ? err.message : err,
    );
  }
  return {
    markdown: await summarizeChunked(keys.openaiKey, input),
    model: FALLBACK_SUMMARY_MODEL,
  };
}

/** The whole transcript in one pass on the platform OpenAI summary model. */
async function summarizeOnOpenAI(
  openaiKey: string,
  input: SummaryInput,
): Promise<MeetingSummary> {
  const markdown = await summarizeWithOpenAI({ ...input, apiKey: openaiKey });
  return { markdown, model: openAISummaryModel() };
}
