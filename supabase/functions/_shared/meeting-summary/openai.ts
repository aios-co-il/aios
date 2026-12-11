// Meeting summaries on the platform OpenAI key (aios#1769). A long-context
// model reads the whole transcript in one pass, so it needs no Claude credits
// and no chunked extraction first.
import { logAiUsage } from "../ai.ts";
import {
  buildSummaryUserPrompt,
  MEETING_SUMMARY_SYSTEM_PROMPT,
} from "../meeting-summary-prompts.ts";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
export const DEFAULT_OPENAI_SUMMARY_MODEL = "gpt-5.5";
// Reasoning tokens count against this cap too, and Hebrew takes many tokens a word.
const MAX_SUMMARY_TOKENS = 32_000;
// Covers the request and reading the reply, and leaves time for the chunked fallback.
const OPENAI_SUMMARY_TIMEOUT_MS = 180_000;

export interface OpenAISummaryInput {
  apiKey: string;
  tenantId: string;
  transcript: string;
  recordingInfo: string;
  focusPrompt: string;
}

/**
 * The full Markdown summary of the full transcript. Throws on a provider
 * error, an empty reply or a reply cut at the token cap, so the caller can
 * fall back instead of saving a partial summary.
 */
export async function summarizeWithOpenAI(
  input: OpenAISummaryInput,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const model = openAISummaryModel();
  const res = await fetchImpl(OPENAI_CHAT_URL, {
    method: "POST",
    signal: AbortSignal.timeout(OPENAI_SUMMARY_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      reasoning_effort: "medium",
      max_completion_tokens: MAX_SUMMARY_TOKENS,
      messages: [
        { role: "system", content: MEETING_SUMMARY_SYSTEM_PROMPT },
        {
          role: "user",
          content: buildSummaryUserPrompt(
            input.transcript,
            input.recordingInfo,
            input.focusPrompt,
          ),
        },
      ],
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`OpenAI ${model} returned ${res.status}: ${detail}`);
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  logAiUsage({
    source: "meeting-summary",
    model,
    tokens_in: data?.usage?.prompt_tokens ?? null,
    tokens_out: data?.usage?.completion_tokens ?? null,
    tenant_id: input.tenantId,
  });
  if (choice?.finish_reason === "length") {
    throw new Error(`OpenAI ${model} stopped at the token cap`);
  }
  if (typeof content !== "string" || !content.trim()) {
    throw new Error(`OpenAI ${model} returned no summary`);
  }
  return content;
}

/** The `MEETING_SUMMARY_OPENAI_MODEL` secret when set, otherwise the default model. */
export function openAISummaryModel(): string {
  return (
    Deno.env.get("MEETING_SUMMARY_OPENAI_MODEL")?.trim() ||
    DEFAULT_OPENAI_SUMMARY_MODEL
  );
}
