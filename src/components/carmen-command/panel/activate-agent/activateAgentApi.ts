import { supabase } from "@/integrations/supabase/client";
import {
  CLASSIC_MINIME_PACK,
  ORG_MINIME_PACK_SETTING_KEY,
  personaMinimePack,
} from "../../../../../supabase/functions/_shared/carmen/minime-packs";
import {
  BUILTIN_PERSONAS,
  ORG_STYLE_SETTING_KEY,
  type BuiltinPersonaKey,
} from "../../../../../supabase/functions/_shared/carmen/personas";

const NEW_AGENT_ENGINE = "gemini-3.5-flash";

export interface NewMainAgent {
  tenantId: string;
  name: string;
  character: BuiltinPersonaKey;
}

/**
 * Creates the org's main agent under any name: `is_carmen` marks it, and the database allows one
 * per org. Returns the error text when the agent was created but its look was not saved.
 */
export async function activateAgent({
  tenantId,
  name,
  character,
}: NewMainAgent): Promise<string | null> {
  const { error } = await supabase.from("ai_agents").insert({
    tenant_id: tenantId,
    name,
    is_carmen: true,
    engine: NEW_AGENT_ENGINE,
    active: true,
  });
  if (error) {
    throw error;
  }
  return saveOrgLook(tenantId, character);
}

/** Saves the character's look as the org's default; returns the error text when that fails. */
async function saveOrgLook(
  tenantId: string,
  character: BuiltinPersonaKey,
): Promise<string | null> {
  const { error } = await supabase.from("tenant_settings").upsert(
    [
      {
        tenant_id: tenantId,
        setting_key: ORG_STYLE_SETTING_KEY,
        setting_value: { style: BUILTIN_PERSONAS[character].look },
      },
      {
        tenant_id: tenantId,
        setting_key: ORG_MINIME_PACK_SETTING_KEY,
        setting_value: {
          pack: personaMinimePack(character) ?? CLASSIC_MINIME_PACK,
        },
      },
    ],
    { onConflict: "tenant_id,setting_key" },
  );
  return error?.message ?? null;
}
