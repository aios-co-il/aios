import { CHAT_CHAIN, type ChatLink } from "../../ai-chain/chat-chain.ts";
import { systemAnthropicKey } from "../../ai-chain/system-keys.ts";
import { ownKeySettings } from "../../org-keys/key-settings.ts";
import { onOwnKeys } from "../../org-keys/paying-org.ts";
import type { DbClient } from "../../supabase-clients.ts";

/** Claude Haiku first, then the internal chain. */
const AIOS_CHAIN: Array<ChatLink> = [
  {
    provider: "anthropic",
    url: "https://api.anthropic.com/v1/messages",
    model: "claude-haiku-5-5",
    usdPerM: [0.1, 0.5],
    key: systemAnthropicKey,
  },
  ...CHAT_CHAIN,
];

/** The correction's models: on the org's own keys if it runs on them, else on AIOS's. */
export async function correctionLinks(
  db: DbClient | undefined,
  tenantId: string | undefined,
): Promise<Array<ChatLink>> {
  const own = db && tenantId ? await ownKeySettings(db, tenantId) : null;
  return own ? onOwnKeys(AIOS_CHAIN, own) : AIOS_CHAIN;
}
