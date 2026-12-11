// Writes a meeting summary from a transcript (aios#1769): the tenant's
// OpenRouter model, then the platform OpenAI model, then the chunked
// gpt-4o-mini path as the last resort.
import {
  buildSummaryUserPrompt,
  MEETING_SUMMARY_SYSTEM_PROMPT,
  prepareDetailedSummarySource,
} from "../meeting-summary-prompts.ts";
import {
  meetingSummaryModel,
  summarizeWithOpenRouter,
} from "../meeting-summary-openrouter.ts";
import { compactTranscript } from "./compact-transcript.ts";
import { openAISummaryModel, summarizeWithOpenAI } from "./openai.ts";

export class AiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestMeetingCompletion(
  openaiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxCompletionTokens: number,
): Promise<string> {
  const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      max_completion_tokens: maxCompletionTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!aiResponse.ok) {
    if (aiResponse.status === 429) {
      throw new AiHttpError(429, "חריגה ממגבלת בקשות, נסה שוב בעוד כמה דקות");
    }
    if (aiResponse.status === 402) {
      throw new AiHttpError(402, "נדרש תשלום - נא להוסיף קרדיטים");
    }
    const errText = await aiResponse.text();
    console.error("AI error:", aiResponse.status, errText);
    throw new Error("שגיאה ביצירת סיכום AI");
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("לא התקבל סיכום מה-AI");
  }
  return content;
}

export interface MeetingSummaryKeys {
  openaiKey: string;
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
  // The strong model runs only on the platform key, never on a tenant's integration key.
  const platformKey = Deno.env.get("OPENAI_API_KEY") ?? "";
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

interface SummaryInput {
  tenantId: string;
  transcript: string;
  recordingInfo: string;
  focusPrompt: string;
}

/** The whole transcript in one pass on the platform OpenAI summary model. */
async function summarizeOnOpenAI(
  openaiKey: string,
  input: SummaryInput,
): Promise<MeetingSummary> {
  const markdown = await summarizeWithOpenAI({ ...input, apiKey: openaiKey });
  return { markdown, model: openAISummaryModel() };
}

/**
 * The old gpt-4o-mini path: a long transcript gets a coverage pass first,
 * because one small-model completion that scans a long transcript and writes
 * the summary drops late agenda items and fills gaps.
 */
async function summarizeChunked(
  openaiKey: string,
  input: SummaryInput,
): Promise<string> {
  const source = await prepareDetailedSummarySource(
    input.transcript,
    (systemPrompt, userPrompt, maxCompletionTokens) =>
      requestMeetingCompletion(
        openaiKey,
        systemPrompt,
        userPrompt,
        maxCompletionTokens,
      ),
  );

  return await requestMeetingCompletion(
    openaiKey,
    MEETING_SUMMARY_SYSTEM_PROMPT,
    buildSummaryUserPrompt(source, input.recordingInfo, input.focusPrompt),
    7_000,
  );
}
