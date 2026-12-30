import { buildSkillsBlockBySlug } from "../../_shared/skills/registry.ts";
import type { AdminClient } from "../types.ts";
import {
  orgKeySettings,
  savedKey,
} from "../../_shared/org-keys/key-settings.ts";

/** The skills whose prompts the writer runs with; the response echoes them. */
export const SKIN_SLUGS = ["seo", "content_writer"];

/** The OpenAI key the tenant runs on and its writer skills block. */
export async function loadWritingSetup(admin: AdminClient, tenantId: string) {
  const [{ settings }, skinBlock] = await Promise.all([
    orgKeySettings(admin, tenantId),
    buildSkillsBlockBySlug(SKIN_SLUGS, tenantId),
  ]);

  return {
    openAiKey: savedKey(settings, "openai_api_key") ?? undefined,
    skinBlock,
  };
}
