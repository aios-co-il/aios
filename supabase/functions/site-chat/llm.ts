import { logAiUsage } from "../_shared/ai.ts";
import {
  MAX_REPLY_TOKENS,
  MODEL_TIMEOUT_MS,
  SITE_CHAT_MODEL,
  SITE_CHAT_USD_PER_M,
} from "./limits.ts";
import { SITE_CHAT_PROMPT } from "./prompt.ts";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

/** One message of the conversation, oldest first. */
export interface ChatMessage {
  role: "visitor" | "lilo";
  content: string;
}

/** The lead details Lilo collected, as she wrote them. */
export interface LeadDetails {
  name: string;
  phone: string;
  business: string;
  need: string;
}

/** Lilo's answer and, once the visitor gave enough, the lead to create. */
export interface LiloAnswer {
  reply: string;
  lead: LeadDetails | null;
}

const LEAD_SCHEMA = {
  type: ["object", "null"],
  additionalProperties: false,
  required: ["name", "phone", "business", "need"],
  properties: {
    name: { type: "string" },
    phone: { type: "string" },
    business: { type: "string" },
    need: { type: "string" },
  },
};

const ANSWER_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "lilo_answer",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["reply", "lead"],
      properties: { reply: { type: "string" }, lead: LEAD_SCHEMA },
    },
  },
};

/**
 * Asks the model for Lilo's next answer. It gets the public prompt and this conversation only, no
 * tools: the lead is part of the structured answer and the caller decides what to do with it.
 * Throws when the model fails or answers out of format.
 */
export async function askLilo(
  apiKey: string,
  history: Array<ChatMessage>,
  tenantId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LiloAnswer> {
  const response = await fetchImpl(OPENAI_CHAT_URL, {
    method: "POST",
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: SITE_CHAT_MODEL,
      reasoning_effort: "low",
      max_completion_tokens: MAX_REPLY_TOKENS,
      response_format: ANSWER_FORMAT,
      messages: [
        { role: "system", content: SITE_CHAT_PROMPT },
        ...history.map((m) => ({
          role: m.role === "visitor" ? "user" : "assistant",
          content: m.content,
        })),
      ],
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`model answered ${response.status}: ${detail}`);
  }

  const body = await response.json();
  const tokensIn = body?.usage?.prompt_tokens ?? 0;
  const tokensOut = body?.usage?.completion_tokens ?? 0;
  logAiUsage({
    source: "site-chat",
    model: SITE_CHAT_MODEL,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_usd:
      (tokensIn * SITE_CHAT_USD_PER_M[0] + tokensOut * SITE_CHAT_USD_PER_M[1]) /
      1e6,
    tenant_id: tenantId,
  });
  return parseAnswer(body?.choices?.[0]?.message?.content);
}

/** Lilo's answer from the model's JSON text; throws when it has no reply. */
export function parseAnswer(content: unknown): LiloAnswer {
  const parsed = JSON.parse(typeof content === "string" ? content : "");
  const reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : "";
  if (!reply) {
    throw new Error("model answer has no reply");
  }
  const lead = parsed.lead;
  if (!lead || typeof lead !== "object") {
    return { reply, lead: null };
  }
  return {
    reply,
    lead: {
      name: field(lead, "name"),
      phone: field(lead, "phone"),
      business: field(lead, "business"),
      need: field(lead, "need"),
    },
  };
}

/** One lead field as trimmed text, empty when the model left it out. */
function field(lead: Record<string, unknown>, key: string): string {
  const value = lead[key];
  return typeof value === "string" ? value.trim().slice(0, 300) : "";
}
