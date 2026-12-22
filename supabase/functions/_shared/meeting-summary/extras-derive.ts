// OpenAI JSON extras derivation with retry and markdown fallback.
import { logAiUsage } from "../ai.ts";
import { buildExtrasFromSummaryMarkdown } from "./extras-markdown.ts";
import { parseSummaryExtras, type SummaryExtras } from "./extras-parse.ts";
import {
  EXTRAS_SCHEMA,
  SUMMARY_EXTRAS_SYSTEM_PROMPT,
} from "./extras-prompt.ts";
import {
  meetingSummaryExtrasModel,
  type SummaryExtrasInput,
} from "./extras-model.ts";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const MAX_EXTRAS_TOKENS = 12_000;
const EXTRAS_TIMEOUT_MS = 90_000;
const DEFAULT_EXTRAS_RETRY_DELAY_MS = 1_500;

/** Retry wait after the first extras model failure; override in tests via env. */
export function meetingSummaryExtrasRetryDelayMs(): number {
  const raw = Deno.env.get("MEETING_SUMMARY_EXTRAS_RETRY_DELAY_MS");
  if (raw === undefined || raw === "") {
    return DEFAULT_EXTRAS_RETRY_DELAY_MS;
  }
  const ms = Number(raw);
  return Number.isFinite(ms) && ms >= 0 ? ms : DEFAULT_EXTRAS_RETRY_DELAY_MS;
}

/** Model call, then markdown-table fallback when JSON extras cannot be made. */
export async function deriveSummaryExtrasWithFallback(
  input: SummaryExtrasInput,
  fetchImpl: typeof fetch = fetch,
): Promise<SummaryExtras | null> {
  try {
    return await deriveSummaryExtras(input, fetchImpl);
  } catch (firstErr) {
    console.warn("[meeting-summary-extras] first derive attempt failed", {
      tenantId: input.tenantId,
      recordingId: input.recordingId ?? null,
      model: meetingSummaryExtrasModel(),
      error: firstErr instanceof Error ? firstErr.message : String(firstErr),
    });
    await delay(meetingSummaryExtrasRetryDelayMs());
    try {
      return await deriveSummaryExtras(input, fetchImpl);
    } catch (retryErr) {
      console.error("[meeting-summary-extras] derive failed after retry", {
        tenantId: input.tenantId,
        recordingId: input.recordingId ?? null,
        error: retryErr instanceof Error ? retryErr.message : String(retryErr),
      });
      return fallbackExtrasFromMarkdown(
        input.summary,
        input.tenantId,
        input.recordingId,
      );
    }
  }
}

/** Asks the extras model; throws on provider error or invalid JSON. */
export async function deriveSummaryExtras(
  input: SummaryExtrasInput,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = EXTRAS_TIMEOUT_MS,
): Promise<SummaryExtras> {
  const model = meetingSummaryExtrasModel();
  const res = await fetchImpl(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      max_completion_tokens: MAX_EXTRAS_TOKENS,
      response_format: { type: "json_schema", json_schema: EXTRAS_SCHEMA },
      messages: [
        { role: "system", content: SUMMARY_EXTRAS_SYSTEM_PROMPT },
        { role: "user", content: buildExtrasUserPrompt(input) },
      ],
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`OpenAI ${model} extras returned ${res.status}: ${detail}`);
  }

  const data = await res.json();
  logAiUsage({
    source: "meeting-summary-extras",
    model,
    tokens_in: data?.usage?.prompt_tokens ?? null,
    tokens_out: data?.usage?.completion_tokens ?? null,
    tenant_id: input.tenantId,
  });
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error(`OpenAI ${model} returned no summary extras`);
  }
  const parsed = parseSummaryExtras(JSON.parse(content));
  console.log("[meeting-summary-extras] derived via model", {
    tenantId: input.tenantId,
    recordingId: input.recordingId ?? null,
    model,
    taskCount: parsed.tasks.length,
  });
  return parsed;
}

function fallbackExtrasFromMarkdown(
  summary: string,
  tenantId: string,
  recordingId?: string,
): SummaryExtras | null {
  const fromMd = buildExtrasFromSummaryMarkdown(summary);
  if (fromMd) {
    console.log(
      "[meeting-summary-extras] derived via markdown table fallback",
      {
        tenantId,
        recordingId: recordingId ?? null,
        taskCount: fromMd.tasks.length,
      },
    );
    return fromMd;
  }
  console.warn("[meeting-summary-extras] no extras from model or markdown", {
    tenantId,
    recordingId: recordingId ?? null,
  });
  return null;
}

function buildExtrasUserPrompt(input: SummaryExtrasInput): string {
  const date = input.meetingDate
    ? `תאריך הפגישה: ${input.meetingDate}\n\n`
    : "";
  return `${date}הסיכום המלא:\n${input.summary}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
