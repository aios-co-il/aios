/**
 * Which built-in character an organization's own surfaces speak as (AIO-654): the Mini Me for
 * the Mini Me style set in Settings → Branding, זומי for an organization that set no style and
 * named its assistant זומי, else none (Carmen herself), with the look its members see.
 */

import type { DbClient } from "../supabase-clients.ts";
import { loadOrgAssistantName } from "./carmen-agent-row.ts";
import { isZumiName } from "./minime-packs.ts";
import {
  type BuiltinPersonaKey,
  ORG_STYLE_SETTING_KEY,
  PERSONA_LOOKS,
  type PersonaLook,
  orgStylePersonaKey,
  parseOrgStyle,
} from "./personas.ts";

type Db = Pick<DbClient, "from">;

/** The organization's built-in character key, its style, and whether its assistant's name chose it. */
export interface OrgCharacterChoice {
  key: BuiltinPersonaKey | null;
  look: PersonaLook;
  byName: boolean;
}

/** The organization's character choice (see the module comment). */
export async function loadOrgCharacterChoice(
  db: Db,
  tenantId: string | null,
): Promise<OrgCharacterChoice> {
  const stored = await loadOrgStyle(db, tenantId);
  const look = stored ?? PERSONA_LOOKS[0];
  const named =
    stored === null && tenantId
      ? await namedOrgCharacterKey(db, tenantId)
      : null;
  return {
    key: named ?? orgStylePersonaKey(look),
    look,
    byName: named !== null,
  };
}

/**
 * The organization's Carmen style (Settings → Branding), or null when it set
 * none, with no tenant, or on a failed read, which is logged.
 */
async function loadOrgStyle(
  db: Db,
  tenantId: string | null,
): Promise<PersonaLook | null> {
  if (!tenantId) {
    return null;
  }
  const { data, error } = await db
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", ORG_STYLE_SETTING_KEY)
    .maybeSingle();
  if (error) {
    console.error("[persona] organization style lookup failed", error.message);
    return null;
  }
  return data ? parseOrgStyle(data.setting_value) : null;
}

/**
 * An organization that set no style and named its assistant זומי speaks as
 * the זומי character, so his call word wakes its main line; else null.
 */
async function namedOrgCharacterKey(
  db: Db,
  tenantId: string,
): Promise<BuiltinPersonaKey | null> {
  return isZumiName(await loadOrgAssistantName(db, tenantId)) ? "zumi" : null;
}
