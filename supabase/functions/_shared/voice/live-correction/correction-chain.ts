import { CHAT_CHAIN, type ChatLink } from "../../ai-chain/chat-chain.ts";
import { systemAnthropicKey } from "../../ai-chain/system-keys.ts";

/** Claude Haiku first, then the internal chain. */
export const CORRECTION_CHAIN: Array<ChatLink> = [
  {
    provider: "anthropic",
    url: "https://api.anthropic.com/v1/messages",
    model: "claude-haiku-5-5",
    usdPerM: [0.1, 0.5],
    key: systemAnthropicKey,
  },
  ...CHAT_CHAIN,
];
