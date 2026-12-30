// Internal text work (cleaning transcripts, summaries, extraction) on OpenRouter first (the
// owner's choice, so the work does not stop on Gemini credit), then Gemini, and OpenAI last, so
// it goes on while any provider is in credit.
import { resolveOpenAIKey } from "../openai/resolve-key.ts";
import { systemGeminiKey, systemOpenRouterKey } from "./system-keys.ts";
import { anthropicWire, openAiWire } from "./wire.ts";

/** One provider link of the chain, in order. */
export type ChatLink = {
  provider: "google" | "openrouter" | "anthropic" | "openai";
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
  // Not the cheapest model: gpt-4o-mini broke names that a voice note had right.
  {
    provider: "openai",
    url: "https://api.openai.com/v1/chat/completions",
    model: "gpt-5.4-mini",
    usdPerM: [0.75, 4.5],
    key: async () => (await resolveOpenAIKey()) ?? "",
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
  /** Each link gets this long, so a stalled one hands over to the next. */
  linkTimeoutMs?: number;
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
    console.info(`[ai-chain] ${link.provider} skipped: no key`);
    return null;
  }
  const wire = link.provider === "anthropic" ? anthropicWire : openAiWire;
  try {
    const r = await (opts.fetchImpl ?? fetch)(link.url, {
      method: "POST",
      headers: { ...wire.headers(key), "Content-Type": "application/json" },
      body: JSON.stringify(wire.body(link.model, prompt, opts.jsonMode)),
      signal: linkSignal(opts),
    });
    if (!r.ok) {
      const detail = (await r.text()).slice(0, 200);
      console.error(`[ai-chain] ${link.provider} ${r.status}`, detail);
      return null;
    }
    const j = await r.json();
    const { text, tokensIn, tokensOut } = wire.answer(j);
    if (!text.trim()) {
      console.error(`[ai-chain] ${link.provider} returned no text`);
      return null;
    }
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

/** The caller's signal and the link's own deadline, whichever comes first. */
function linkSignal(opts: ChainOptions): AbortSignal | undefined {
  if (!opts.linkTimeoutMs) {
    return opts.signal;
  }
  const deadline = AbortSignal.timeout(opts.linkTimeoutMs);
  return opts.signal ? AbortSignal.any([opts.signal, deadline]) : deadline;
}
