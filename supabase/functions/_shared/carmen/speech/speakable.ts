/**
 * A written text made sayable before any voice engine hears it: normalized (normalize.ts), then
 * the org's and the built-in pronunciations (pronounce.ts). The written text keeps its digits;
 * only what is spoken goes through here. A failed step is logged and speaks the text it got so far.
 */
import type { DbClient } from "../../supabase-clients.ts";
import { loadPronunciations } from "../pronunciations/dictionary.ts";
import { normalizeSpoken } from "./normalize.ts";
import { sayTerms } from "./pronounce.ts";

/** The org whose own pronunciations are used; `tenantId` comes from a checked line or route. */
export type SpeakingOrg = { db: () => DbClient; tenantId: string };

/** The text as it is said; without an org, with the built-in pronunciations only. */
export async function speakable(
  text: string,
  org?: SpeakingOrg,
): Promise<string> {
  let said = text;
  try {
    said = normalizeSpoken(text);
    const own = org ? await loadPronunciations(org.db(), org.tenantId) : [];
    said = sayTerms(said, own);
  } catch (error) {
    console.error(
      "[carmen-speech] spoken text kept as it was:",
      error instanceof Error ? error.message : String(error),
    );
  }
  // An emoji-only text has nothing left to say; the engine gets it as it was.
  return said.trim() ? said : text;
}
