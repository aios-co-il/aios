import { jsonChat } from "../_shared/public-chat/json-chat.ts";
import type { ChatProvider } from "../_shared/public-chat/providers.ts";
import type { QuestionSet } from "./config.ts";
import {
  MAX_REPLY_TOKENS,
  MODEL_TIMEOUT_MS,
  ONBOARDING_USD_PER_M,
} from "./limits.ts";
import { onboardingPrompt } from "./prompt.ts";

/** One message of the conversation, oldest first. */
export interface ChatMessage {
  role: "visitor" | "lilo";
  content: string;
}

/** Lilo's next message, the answers it recorded from the last visitor message, and whether all are in. */
export interface OnboardingAnswer {
  reply: string;
  answers: Record<string, string>;
  done: boolean;
}

const ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "answers", "done"],
  properties: {
    reply: { type: "string" },
    answers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "answer"],
        properties: { key: { type: "string" }, answer: { type: "string" } },
      },
    },
    done: { type: "boolean" },
  },
};

/**
 * Asks the models, in order, for Lilo's next message. They get the question set, what is known,
 * the answers so far and this conversation only, no tools. Throws ModelsUnavailable when none
 * gave a usable answer.
 */
export async function askOnboarding(
  providers: Array<ChatProvider>,
  set: QuestionSet,
  answers: Record<string, string>,
  known: Record<string, string>,
  history: Array<ChatMessage>,
  tenantId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OnboardingAnswer> {
  const { value } = await jsonChat(
    {
      source: "onboarding-chat",
      tenantId,
      system: onboardingPrompt(set, answers, known),
      turns: history.map((m) => ({
        role: m.role === "visitor" ? "user" : "assistant",
        content: m.content,
      })),
      schemaName: "onboarding_answer",
      schema: ANSWER_SCHEMA,
      maxTokens: MAX_REPLY_TOKENS,
      timeoutMs: MODEL_TIMEOUT_MS,
      openaiUsdPerM: ONBOARDING_USD_PER_M,
    },
    providers,
    (content) => parseAnswer(content, set),
    fetchImpl,
  );
  return value;
}

/**
 * Lilo's answer from the model's JSON text, keeping only answers to questions of the set. Throws
 * when it has no reply or is out of shape, so the next model is tried.
 */
export function parseAnswer(
  content: unknown,
  set: QuestionSet,
): OnboardingAnswer {
  const parsed = JSON.parse(typeof content === "string" ? content : "");
  const reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : "";
  if (!reply) {
    throw new Error("model answer has no reply");
  }
  if (!Array.isArray(parsed.answers) || typeof parsed.done !== "boolean") {
    throw new Error("model answer is out of shape");
  }
  const keys = new Set(set.questions.map((q) => q.key));
  const answers: Record<string, string> = {};
  for (const item of parsed.answers) {
    const key = typeof item?.key === "string" ? item.key : "";
    const answer = typeof item?.answer === "string" ? item.answer.trim() : "";
    if (keys.has(key) && answer) {
      answers[key] = answer.slice(0, 2000);
    }
  }
  return { reply, answers, done: parsed.done === true };
}
