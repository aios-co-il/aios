// Internal text work (cleaning transcripts, summaries, extraction) on OpenRouter first (the
// owner's choice, so the work does not stop on Gemini credit) and then Gemini, never OpenAI.
// OpenAI stays only in the onboarding and site chats.
import { systemGeminiKey, systemOpenRouterKey } from "./system-keys.ts";

/** One provider link of the chain, in order. */
export type ChatLink = {
  provider: "google" | "openrouter";
  url: string;
  model: string;
  /** USD per million input and output tokens. */
  usdPerM: [number, number];
  key: () => Promise<string>;
};

export const CHAT_CHAIN: Array<ChatLink> = [
  {
    provider: "openrouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "google/gemini-2.5-flash-lite",
    usdPerM: [0.1, 0.4],
    key: systemOpenRouterKey,
  },
  {
    provider: "google",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.5-flash-lite",
    usdPerM: [0.1, 0.4],
    key: systemGeminiKey,
  },
];

export type ChainAnswer = {
  text: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
};

export type ChainOptions = {
  jsonMode?: boolean;
  signal?: AbortSignal;
  links?: Array<ChatLink>;
  fetchImpl?: typeof fetch;
};

/** The first link's answer that works, or null when every link is missing or fails. */
export async function chainChat(
  prompt: string,
  opts: ChainOptions = {},
): Promise<ChainAnswer | null> {
  for (const link of opts.links ?? CHAT_CHAIN) {
    if (opts.signal?.aborted) {
      return null;
    }
    const answer = await askLink(link, prompt, opts);
    if (answer) {
      return answer;
    }
  }
  return null;
}

async function askLink(
  link: ChatLink,
  prompt: string,
  opts: ChainOptions,
): Promise<ChainAnswer | null> {
  const key = await link.key();
  if (!key) {
    // A missing key is otherwise silent: the chain falls to the next provider with no trace.
    console.error(`[ai-chain] ${link.provider} skipped: no key`);
    return null;
  }
  const body: Record<string, unknown> = {
    model: link.model,
    messages: [{ role: "user", content: prompt }],
  };
  if (opts.jsonMode) {
    body.response_format = { type: "json_object" };
  }
  try {
    const r = await (opts.fetchImpl ?? fetch)(link.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: opts.signal,
    });
    if (!r.ok) {
      const detail = (await r.text()).slice(0, 200);
      console.error(`[ai-chain] ${link.provider} ${r.status}`, detail);
      return null;
    }
    const j = await r.json();
    const text = j?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      console.error(`[ai-chain] ${link.provider} returned no text`);
      return null;
    }
    const tokensIn = Number(j?.usage?.prompt_tokens) || 0;
    const tokensOut = Number(j?.usage?.completion_tokens) || 0;
    const [usdIn, usdOut] = link.usdPerM;
    return {
      text,
      model: `${link.provider}/${link.model.replace(/^google\//, "")}`,
      tokensIn,
      tokensOut,
      costUsd: +((tokensIn * usdIn + tokensOut * usdOut) / 1e6).toFixed(6),
    };
  } catch (e) {
    if (!opts.signal?.aborted) {
      console.error(`[ai-chain] ${link.provider} request failed`, e);
    }
    return null;
  }
}
