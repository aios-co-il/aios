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

/** LABEL map for direct providers (interim acks / engine lines). */
export const DIRECT_PROVIDER_HEBREW: Record<WhatsAppDirectProvider, string> = {
  claude: "קלוד",
  cursor: "קרסר",
  grok: "גרוק",
};
