/**
 * The links a visitor sends in the onboarding chat (David, 31.12): every one is kept in the
 * card's links (folder_links), read from his own messages and not from the model's summary, which
 * can leave some out.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ChatMessage } from "./llm.ts";

/** One link as the card stores it. */
export interface CardLink {
  name: string;
  url: string;
}

/** The card the links go to: a client or a lead of the org. */
export interface LinkCard {
  tenantId: string;
  clientId: string | null;
  leadId: string | null;
}

/** Links kept from one conversation: the chat is public, so a flood of them is cut. */
const MAX_LINKS = 40;
const MAX_URL_CHARS = 1000;

const WITH_SCHEME = String.raw`https?:\/\/[^\s<>"']+`;
// Without http(s):// only an address with a common ending counts, so "מחיר.טוב" or a file name
// is not taken for a site. An address after @ is an e-mail.
const BARE = String.raw`(?<![\w@.\/-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|il|io|me|gl|ly|be|tv|co|biz|info|shop|store|app|site|online|link|studio)(?![\w@-])(?:[\/?#][^\s<>"']*)?`;
const LINK = new RegExp(`${WITH_SCHEME}|${BARE}`, "gi");
const TRAILING = /[.,;:!?)\]}*_|׳״]+$/;

/** The name shown for known sites, by host; any other link is named by its host. */
const SITE_NAMES: Array<[RegExp, string]> = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "פייסבוק"],
  [/(^|\.)instagram\.com$/, "אינסטגרם"],
  [/(^|\.)tiktok\.com$/, "טיקטוק"],
  [/(^|\.)linkedin\.com$/, "לינקדאין"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "יוטיוב"],
  [/^(drive|docs)\.google\.com$/, "גוגל דרייב"],
  [/^(maps\.app\.goo\.gl|maps\.google\.com|g\.page)$/, "גוגל מפות"],
  [/^wa\.me$/, "וואטסאפ"],
];

/** Every link in the visitor's messages, once each, in the order he sent them. */
export function visitorLinks(messages: Array<ChatMessage>): Array<CardLink> {
  const links = new Map<string, CardLink>();
  for (const message of messages) {
    if (message.role !== "visitor") {
      continue;
    }
    for (const [raw] of message.content.matchAll(LINK)) {
      const link = cardLink(raw);
      if (link && links.size < MAX_LINKS) {
        links.set(link.url, links.get(link.url) ?? link);
      }
    }
  }
  return [...links.values()];
}

/** The written address as a card link; null when it is not a plain web address. */
function cardLink(raw: string): CardLink | null {
  const written = raw.replace(TRAILING, "");
  const address = /^https?:\/\//i.test(written)
    ? written
    : `https://${written}`;
  if (!URL.canParse(address)) {
    return null;
  }
  const { href, hostname, username, password } = new URL(address);
  if (!hostname.includes(".") || username || password) {
    return null;
  }
  if (href.length > MAX_URL_CHARS) {
    return null;
  }
  const host = hostname.replace(/^www\./, "");
  const known = SITE_NAMES.find(([pattern]) => pattern.test(host));
  return { name: known?.[1] ?? host, url: href };
}

/**
 * Adds the links to the card's own links in one statement (onboarding_add_card_links): a link the
 * card already has is skipped and nothing there changes. A failure is logged and does not stop
 * the chat; the end of the chat saves all of them again.
 */
export async function saveCardLinks(
  db: Pick<DbClient, "rpc">,
  card: LinkCard,
  links: Array<CardLink>,
): Promise<void> {
  if (links.length === 0 || (!card.clientId && !card.leadId)) {
    return;
  }
  const { error } = await db.rpc("onboarding_add_card_links", {
    p_tenant_id: card.tenantId,
    p_client_id: card.clientId ?? undefined,
    p_lead_id: card.clientId ? undefined : (card.leadId ?? undefined),
    p_links: links.map(({ name, url }) => ({ name, url })),
  });
  if (error) {
    console.error(`onboarding-chat links not saved: ${error.message}`);
  }
}
