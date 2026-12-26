import { jsonChat } from "../_shared/public-chat/json-chat.ts";
import type { ChatProvider } from "../_shared/public-chat/providers.ts";
import {
  MAX_REPLY_TOKENS,
  MODEL_TIMEOUT_MS,
  SITE_CHAT_USD_PER_M,
} from "./limits.ts";
import { SITE_CHAT_PROMPT } from "./prompt.ts";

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

const ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "lead"],
  properties: { reply: { type: "string" }, lead: LEAD_SCHEMA },
};

/**
 * Asks the models, in order, for Lilo's next answer. They get the public prompt and this
 * conversation only, no tools: the lead is part of the structured answer and the caller decides
 * what to do with it. Throws ModelsUnavailable when none gave a usable answer.
 */
export async function askLilo(
  providers: Array<ChatProvider>,
  history: Array<ChatMessage>,
  tenantId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LiloAnswer> {
  const { value } = await jsonChat(
    {
      source: "site-chat",
      tenantId,
      system: SITE_CHAT_PROMPT,
      turns: history.map((m) => ({
        role: m.role === "visitor" ? "user" : "assistant",
        content: m.content,
      })),
      schemaName: "lilo_answer",
      schema: ANSWER_SCHEMA,
      maxTokens: MAX_REPLY_TOKENS,
      timeoutMs: MODEL_TIMEOUT_MS,
      openaiUsdPerM: SITE_CHAT_USD_PER_M,
    },
    providers,
    parseAnswer,
    fetchImpl,
  );
  return value;
}

/**
 * Lilo's answer from the model's JSON text; throws when it has no reply or its lead is out of
 * shape, so the next model is tried.
 */
export function parseAnswer(content: unknown): LiloAnswer {
  const parsed = JSON.parse(typeof content === "string" ? content : "");
  const reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : "";
  if (!reply) {
    throw new Error("model answer has no reply");
  }
  const lead = parsed.lead;
  if (lead === null || lead === undefined) {
    return { reply, lead: null };
  }
  const keys = ["name", "phone", "business", "need"];
  if (
    typeof lead !== "object" ||
    keys.some((k) => typeof lead[k] !== "string")
  ) {
    throw new Error("model lead is out of shape");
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
