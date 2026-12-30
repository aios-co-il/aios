/**
 * Keys for AIOS's own helpers (ai.ts) when they work for an org: `paidBy` names the org, from a
 * trusted tenant id. An org on its own keys pays with them and AIOS's never stand in; any other
 * org, and work without one, runs on AIOS's keys.
 */
import { CHAT_CHAIN, type ChatLink } from "../ai-chain/chat-chain.ts";
import { resolveOpenAIKey } from "../openai/resolve-key.ts";
import { serviceClient } from "../supabase-clients.ts";
import {
  type KeySettings,
  ownKeySettings,
  payingOpenAiKey,
  savedKey,
} from "./key-settings.ts";

/** Joins AIOS's chain for an org whose only key may be OpenAI's. */
const LIGHT_OPENAI: ChatLink = {
  provider: "openai",
  url: "https://api.openai.com/v1/chat/completions",
  model: "gpt-4o-mini",
  usdPerM: [0.15, 0.6],
  key: async () => (await resolveOpenAIKey()) ?? "",
};

/** The OpenAI key for the org's work, or null when it has none. Throws on a failed read. */
export async function openAiKeyFor(
  paidBy: string | undefined,
): Promise<string | null> {
  return paidBy
    ? await payingOpenAiKey(serviceClient(), paidBy)
    : await resolveOpenAIKey();
}

/** The chat providers of an org on its own keys, or undefined for AIOS's chain. */
export async function chatLinksFor(
  paidBy: string | undefined,
): Promise<Array<ChatLink> | undefined> {
  const own = paidBy ? await ownKeySettings(serviceClient(), paidBy) : null;
  return own ? ownChatLinks(own) : undefined;
}

/** Light models on the keys the org saved, the cheapest first. */
export function ownChatLinks(own: KeySettings): Array<ChatLink> {
  return onOwnKeys([...CHAT_CHAIN, LIGHT_OPENAI], own);
}

/** The links whose provider the org saved a key for, each on that key. */
export function onOwnKeys(
  links: Array<ChatLink>,
  own: KeySettings,
): Array<ChatLink> {
  return links.flatMap((link) => {
    const key = savedKey(own, `${link.provider}_api_key`);
    return key ? [{ ...link, key: () => Promise.resolve(key) }] : [];
  });
}
