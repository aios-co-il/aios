/**
 * Hebrew-first display names for WhatsApp direct / brain routes (shared across tenants).
 */
import type { WhatsAppDirectProvider } from "../agent-channel/whatsapp-direct-logic.ts";

const SLUG_TO_HEBREW: Record<string, string> = {
  grok: "גרוק",
  claude: "קלוד",
  cursor: "קרסר",
  codex: "קודקס",
};

const LEGACY_ENGLISH: Record<string, string> = {
  "grok bot direct": "גרוק",
  "claude direct": "קלוד",
  "cursor direct": "קרסר",
  "codex direct": "קודקס",
};

/** Route label for WhatsApp outbound; project routes keep their configured Hebrew name. */
export function hebrewWhatsAppRouteLabel(
  slug: string,
  storedLabel: string,
): string {
  const bySlug = SLUG_TO_HEBREW[slug.trim().toLowerCase()];
  if (bySlug) {
    return bySlug;
  }
  const legacy = LEGACY_ENGLISH[storedLabel.trim().toLowerCase()];
  if (legacy) {
    return legacy;
  }
  return storedLabel.trim();
}

/**
 * The name a project route's WhatsApp replies open with: its first Hebrew name among its label,
 * trigger word and aliases ("CTO" with alias "סי טי או" answers as "סי טי או"), else null.
 */
export function routeHebrewName(route: {
  label: string;
  trigger_word: string;
  aliases?: Array<string> | null;
}): string | null {
  const names = [route.label, route.trigger_word, ...(route.aliases ?? [])];
  return (
    names
      .map((name) => name.trim())
      .find((name) => /^\p{Script=Hebrew}/u.test(name)) ?? null
  );
}

/** LABEL map for direct providers (interim acks / engine lines). */
export const DIRECT_PROVIDER_HEBREW: Record<WhatsAppDirectProvider, string> = {
  claude: "קלוד",
  cursor: "קרסר",
  grok: "גרוק",
};
