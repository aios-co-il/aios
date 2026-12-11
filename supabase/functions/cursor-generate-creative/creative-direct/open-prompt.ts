import { CREATIVE_DIRECT_SKIN_SLUG } from "../../_shared/creativeDirectStanding.ts";
import { CREATIVE_DIRECT_IDENTITY } from "./identity.ts";
import { loadTasteLessons } from "./lessons.ts";
import { loadCreativeSkinText } from "./skin.ts";

/** The first message of a new Creative Direct chat: identity, skin and taste memory. */
export async function buildOpenPrompt(tenantId: string): Promise<string> {
  const skin = await loadCreativeSkinText(tenantId);
  const taste = await loadTasteLessons(tenantId);
  return [
    CREATIVE_DIRECT_IDENTITY,
    "STANDING SKILL — read once, keep forever: .cursor/skills/creative-direct/SKILL.md",
    "Also read .cursor/skills/create-premium-hebrew-ads/SKILL.md.",
    "Later messages are JOBS only. Do not ask to be re-briefed.",
    `CARMEN איש קריאייטיב SKIN (ai_skills.${CREATIVE_DIRECT_SKIN_SLUG}) — this evolves from rejects:\n${skin}`,
    taste && `TASTE MEMORY:\n${taste}`,
    "Reply that קריאייטיב דיירקט is open and waiting for jobs, then wait.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
