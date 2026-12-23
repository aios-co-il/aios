// One JSON answer from the first provider that gives a usable one. A provider that fails (no
// credit, quota, outage, timeout, bad key) or answers out of format is skipped for the next one;
// when all fail, ModelsUnavailable tells the caller to keep the visitor waiting politely.
import { logAiUsage } from "../ai.ts";
import type { ChatProvider } from "./providers.ts";

/** One turn of the conversation as the model sees it. */
export interface JsonChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** What to ask: the instructions, the conversation and the JSON schema of the answer. */
export interface JsonChatRequest {
  source: string;
  tenantId: string;
  system: string;
  turns: Array<JsonChatTurn>;
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  timeoutMs: number;
  /** USD per million [in, out] tokens of the OpenAI model, for ai_usage_log. */
  openaiUsdPerM: [number, number];
}

/** No provider gave a usable answer; `failures` says why, per provider, for the logs. */
export class ModelsUnavailable extends Error {
  constructor(readonly failures: Array<string>) {
    super(`no model answered: ${failures.join(" | ")}`);
    this.name = "ModelsUnavailable";
  }
}

/** A backup's turn waits less, so a visitor is not left long when the first one timed out. */
const BACKUP_TIMEOUT_MS = 20_000;

/**
 * Asks each provider in order and returns the first answer `parse` accepts, with the provider
 * that gave it. Throws ModelsUnavailable when none did.
 */
export async function jsonChat<T>(
  request: JsonChatRequest,
  providers: Array<ChatProvider>,
  parse: (content: unknown) => T,
  fetchImpl: typeof fetch = fetch,
): Promise<{ value: T; provider: ChatProvider["name"] }> {
  const failures: Array<string> = [];
  for (const [index, provider] of providers.entries()) {
    try {
      const content = await ask(request, provider, index === 0, fetchImpl);
      const value = parse(content);
      if (index > 0) {
        console.warn(
          `[public-chat] ${request.source} answered by backup ${provider.name}`,
        );
      }
      return { value, provider: provider.name };
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      failures.push(`${provider.name}: ${why.slice(0, 200)}`);
    }
  }
  throw new ModelsUnavailable(failures.length ? failures : ["no model key"]);
}

/** One provider's answer text; throws on an HTTP error or a timeout. */
async function ask(
  request: JsonChatRequest,
  provider: ChatProvider,
  first: boolean,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  const response = await fetchImpl(provider.url, {
    method: "POST",
    signal: AbortSignal.timeout(first ? request.timeoutMs : BACKUP_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${provider.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody(request, provider)),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`answered ${response.status}: ${detail}`);
  }

  const body = await response.json();
  logUsage(request, provider, body?.usage);
  return stripFence(body?.choices?.[0]?.message?.content);
}

/** The chat request body: OpenAI enforces the schema; a backup gets it as an instruction. */
export function requestBody(
  request: JsonChatRequest,
  provider: ChatProvider,
): Record<string, unknown> {
  const turns = request.turns.map((t) => ({
    role: t.role,
    content: t.content,
  }));
  if (provider.strictSchema) {
    return {
      model: provider.model,
      reasoning_effort: "low",
      max_completion_tokens: request.maxTokens,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: request.schemaName,
          strict: true,
          schema: request.schema,
        },
      },
      messages: [{ role: "system", content: request.system }, ...turns],
    };
  }
  const format = `\n\nהחזירי JSON אחד בלבד, בלי טקסט לפניו או אחריו ובלי סימוני קוד, שמתאים לסכמה הזאת:\n${JSON.stringify(
    request.schema,
  )}`;
  return {
    model: provider.model,
    max_tokens: request.maxTokens,
    messages: [{ role: "system", content: request.system + format }, ...turns],
  };
}

/** The answer without a ```json fence a backup model may add. */
export function stripFence(content: unknown): unknown {
  if (typeof content !== "string") {
    return content;
  }
  const match = content.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return match ? match[1] : content;
}

function logUsage(
  request: JsonChatRequest,
  provider: ChatProvider,
  usage: { prompt_tokens?: number; completion_tokens?: number } | undefined,
): void {
  const tokensIn = usage?.prompt_tokens ?? 0;
  const tokensOut = usage?.completion_tokens ?? 0;
  const [usdIn, usdOut] = request.openaiUsdPerM;
  logAiUsage({
    source: request.source,
    model: provider.model,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_usd:
      provider.name === "openai"
        ? (tokensIn * usdIn + tokensOut * usdOut) / 1e6
        : null,
    tenant_id: request.tenantId,
    meta: provider.name === "openai" ? undefined : { backup: provider.name },
  });
}
