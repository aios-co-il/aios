import { buildLLMChain } from "../../run-ai-agent/llm/chain.ts";
import { estimateOpenAICostUSD, logAiUsage, resolveOpenAIKey } from "../ai.ts";
import { isRecord } from "../is-record.ts";
import { llmEndpoint } from "../llm-endpoint.ts";
import { orgKeySource } from "../org-keys/key-source.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { LeadTurn } from "./conversation.ts";

const TIMEOUT_MS = 30_000;
const MAX_REPLY_CHARS = 1500;
const MAX_NOTE_CHARS = 500;

/** The last model of an org that never chose its keys, on AIOS's OpenAI key. */
const AIOS_MODEL = "openai/gpt-5.4-mini";

/** The agent's answer: what the lead gets, and what goes on the lead's card. */
export type LeadAnswer = {
  reply: string;
  note: string | null;
  status: string | null;
};

type Target = { url: string; key: string; model: string; label: string };

/**
 * Asks the agent's model for its next answer: its own engine, then the other models on the keys
 * the org runs on, then AIOS's key where nobody chose the org's keys. It gets the prompt and
 * this conversation only, and no tools: what it wants on the card is part of the answer and the
 * caller decides. Throws when every model failed.
 */
export async function askLeadModel(input: {
  db: DbClient;
  tenantId: string;
  engine: string;
  prompt: string;
  turns: Array<LeadTurn>;
  fetchImpl: typeof fetch;
}): Promise<LeadAnswer> {
  const failures: Array<string> = [];
  for (const target of await modelTargets(input)) {
    try {
      return await askTarget(target, input);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`[lead-agent] ${target.label} failed: ${reason}`);
      failures.push(`${target.label}: ${reason}`);
    }
  }
  throw new Error(`no model answered (${failures.join("; ") || "no AI key"})`);
}

async function modelTargets(input: {
  db: DbClient;
  tenantId: string;
  engine: string;
}): Promise<Array<Target>> {
  const own = await buildLLMChain(input.db, input.tenantId, input.engine);
  if (await orgKeySource(input.db, input.tenantId)) {
    return own;
  }
  const aiosKey = await resolveOpenAIKey();
  if (!aiosKey) {
    return own;
  }
  const { url, model } = llmEndpoint(AIOS_MODEL);
  return [...own, { url, model, key: aiosKey, label: `aios ${AIOS_MODEL}` }];
}

/** One model's answer; throws when it fails or answers out of format. */
async function askTarget(
  target: Target,
  input: Parameters<typeof askLeadModel>[0],
): Promise<LeadAnswer> {
  const response = await input.fetchImpl(target.url, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${target.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: target.model,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: input.prompt }, ...input.turns],
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);
    throw new Error(`${response.status} ${detail}`);
  }
  const body = await response.json();
  const tokensIn = body?.usage?.prompt_tokens ?? 0;
  const tokensOut = body?.usage?.completion_tokens ?? 0;
  logAiUsage({
    source: "lead-agent",
    model: target.model,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_usd: estimateOpenAICostUSD(target.model, tokensIn, tokensOut),
    tenant_id: input.tenantId,
  });
  return parseLeadAnswer(body?.choices?.[0]?.message?.content);
}

/** The answer in the model's text, fenced or not; throws when it holds no reply. */
export function parseLeadAnswer(content: unknown): LeadAnswer {
  const json =
    typeof content === "string" ? content.match(/\{[\s\S]*\}/) : null;
  const parsed: unknown = JSON.parse(json?.[0] ?? "null");
  const reply = isRecord(parsed) ? text(parsed.reply, MAX_REPLY_CHARS) : null;
  if (!isRecord(parsed) || !reply) {
    throw new Error("the answer has no reply");
  }
  return {
    reply,
    note: text(parsed.note, MAX_NOTE_CHARS),
    status: text(parsed.status, 100),
  };
}

function text(value: unknown, max: number): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed && trimmed !== "null" ? trimmed.slice(0, max) : null;
}
