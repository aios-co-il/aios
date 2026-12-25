import { CHAT_CHAIN, type ChatLink } from "../../ai-chain/chat-chain.ts";
import { systemAnthropicKey } from "../../ai-chain/system-keys.ts";
import { resolveOpenAIKey } from "../../openai/resolve-key.ts";

/**
 * Claude Haiku first, then the internal chain, and OpenAI last, so the correction does not stop
 * when a provider is out of credit (on 2026-12-25 the internal chain alone had no working link).
 */
export const CORRECTION_CHAIN: Array<ChatLink> = [
  {
    provider: "anthropic",
    url: "https://api.anthropic.com/v1/messages",
    model: "claude-haiku-5-5",
    usdPerM: [0.1, 0.5],
    key: systemAnthropicKey,
  },
  ...CHAT_CHAIN,
  {
    provider: "openai",
    url: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
    usdPerM: [0.15, 0.6],
    key: async () => (await resolveOpenAIKey()) ?? "",
  },
];
