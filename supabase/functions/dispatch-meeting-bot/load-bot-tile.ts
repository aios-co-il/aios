/**
 * Which character the meeting bot shows: a character pack's own tile (לילו, זומי) when the
 * sender's character draws with that pack (their pick, else the org's Mini Me pack), else none here and the bot keeps its usual
 * picture. Every read is keyed by the sender's org.
 */
import { loadOrgAssistantName } from "../_shared/carmen/load-carmen-agent.ts";
import {
  ORG_MINIME_PACK_SETTING_KEY,
  orgMinimePack,
  personaMinimePack,
} from "../_shared/carmen/minime-packs.ts";
import {
  type MeetingBotTile,
  isCharacterTile,
} from "../_shared/meeting-bot/bot-picture.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

type Db = Pick<DbClient, "from">;

/** The pack's tile when the sender's character draws with לילו's or זומי's pack, else null. A failed read is logged and read as null. */
export async function loadCharacterMeetingBotTile(
  db: Db,
  tenantId: string,
  userId: string | null,
): Promise<MeetingBotTile | null> {
  try {
    const picked = personaMinimePack(
      await loadPickedPersonaKey(db, tenantId, userId),
    );
    const pack = picked ?? (await loadOrgPack(db, tenantId));
    return isCharacterTile(pack) ? pack : null;
  } catch (err) {
    console.error(
      "[dispatch-meeting-bot] character lookup failed, using the usual picture",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

/** The sender's picked character key in the org, or null with no sender or no pick. */
async function loadPickedPersonaKey(
  db: Db,
  tenantId: string,
  userId: string | null,
): Promise<string | null> {
  if (!userId) {
    return null;
  }
  const { data, error } = await db
    .from("carmen_persona_choices")
    .select("persona_key")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`persona choice: ${error.message}`);
  }
  return data?.persona_key ?? null;
}

/** The org's Mini Me pack, as the site reads it (`useCarmenMinimePack`). */
async function loadOrgPack(db: Db, tenantId: string) {
  const [setting, orgName] = await Promise.all([
    db
      .from("tenant_settings")
      .select("setting_value")
      .eq("tenant_id", tenantId)
      .eq("setting_key", ORG_MINIME_PACK_SETTING_KEY)
      .maybeSingle(),
    loadOrgAssistantName(db, tenantId),
  ]);
  if (setting.error) {
    throw new Error(`org pack: ${setting.error.message}`);
  }
  return orgMinimePack(setting.data?.setting_value ?? null, orgName);
}
