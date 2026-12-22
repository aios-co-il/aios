import { logAiUsage } from "../_shared/ai.ts";
import type { QuestionSet } from "./config.ts";
import {
  MAX_REPLY_TOKENS,
  MODEL_TIMEOUT_MS,
  ONBOARDING_MODEL,
  ONBOARDING_USD_PER_M,
} from "./limits.ts";
import { onboardingPrompt } from "./prompt.ts";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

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

const ANSWER_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "onboarding_answer",
    strict: true,
    schema: {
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
    },
  },
};

/**
 * Asks the model for Lilo's next message. It gets the question set, the answers so far and this
 * conversation only, no tools. Throws when the model fails or answers out of format.
 */
export async function askOnboarding(
  apiKey: string,
  set: QuestionSet,
  answers: Record<string, string>,
  history: Array<ChatMessage>,
  tenantId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OnboardingAnswer> {
  const response = await fetchImpl(OPENAI_CHAT_URL, {
    method: "POST",
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: ONBOARDING_MODEL,
      reasoning_effort: "low",
      max_completion_tokens: MAX_REPLY_TOKENS,
      response_format: ANSWER_FORMAT,
      messages: [
        { role: "system", content: onboardingPrompt(set, answers) },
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
    source: "onboarding-chat",
    model: ONBOARDING_MODEL,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_usd:
      (tokensIn * ONBOARDING_USD_PER_M[0] +
        tokensOut * ONBOARDING_USD_PER_M[1]) /
      1e6,
    tenant_id: tenantId,
  });
  return parseAnswer(body?.choices?.[0]?.message?.content, set);
}

/**
 * Lilo's answer from the model's JSON text, keeping only answers to questions of the set. Throws
 * when it has no reply.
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
  const keys = new Set(set.questions.map((q) => q.key));
  const answers: Record<string, string> = {};
  for (const item of Array.isArray(parsed.answers) ? parsed.answers : []) {
    const key = typeof item?.key === "string" ? item.key : "";
    const answer = typeof item?.answer === "string" ? item.answer.trim() : "";
    if (keys.has(key) && answer) {
      answers[key] = answer.slice(0, 2000);
    }
  }
  return { reply, answers, done: parsed.done === true };
}
