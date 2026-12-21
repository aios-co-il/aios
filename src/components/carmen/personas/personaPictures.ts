import { supabase } from "@/integrations/supabase/client";
import { edgeFunctionErrorMessage } from "@/lib/edgeFunctionInvoke";
import { PERSONA_SKIN_SLUGS } from "../../../../supabase/functions/_shared/carmen/persona-skins.ts";

/** A picture offered for a new character: its stored path and a link to show it. */
export interface PictureOption {
  path: string;
  url: string;
}

/** How many role skins a character gets (carmen-persona-image makes one per role). */
export const PERSONA_SKIN_COUNT = PERSONA_SKIN_SLUGS.length;

/**
 * When this browser last asked for a character's skins and the skins it had
 * then, so its list refreshes until each one is replaced.
 */
const skinRequests = new Map<string, { at: number; before: Set<string> }>();
const SKIN_RUN_MS = 10 * 60 * 1000;

/** Two pictures made from the description, stored in the org's folder. */
export async function draftPersonaPictures(
  tenantId: string,
  description: string,
): Promise<Array<PictureOption>> {
  const { data, error } = await supabase.functions.invoke(
    "carmen-persona-image",
    { body: { action: "draft", tenantId, description } },
  );
  if (error) {
    throw new Error(
      await edgeFunctionErrorMessage(error, "יצירת התמונה נכשלה"),
    );
  }
  return (data as { options: Array<PictureOption> }).options;
}

/** Starts making the character's role skins from its picture; they arrive over a few minutes. */
export async function requestPersonaSkins(
  tenantId: string,
  personaId: string,
  /** The skins the character has now; a remake replaces each of them. */
  currentSkins: Record<string, string> = {},
): Promise<void> {
  const { error } = await supabase.functions.invoke("carmen-persona-image", {
    body: { action: "skins", tenantId, personaId },
  });
  if (error) {
    throw new Error(
      await edgeFunctionErrorMessage(error, "יצירת הסקינים נכשלה"),
    );
  }
  skinRequests.set(personaId, {
    at: Date.now(),
    before: new Set(Object.values(currentSkins)),
  });
}

/**
 * Whether skins this browser asked for may still be arriving: asked lately,
 * and some role has no skin or still the one it had before the request.
 */
export function skinsArriving(
  personas: Array<{ rowId: string | null; skinPaths: Record<string, string> }>,
): boolean {
  const since = Date.now() - SKIN_RUN_MS;
  return personas.some((persona) => {
    const request = persona.rowId ? skinRequests.get(persona.rowId) : null;
    if (!request || request.at <= since) {
      return false;
    }
    const paths = Object.values(persona.skinPaths);
    return (
      paths.length < PERSONA_SKIN_COUNT ||
      paths.some((path) => request.before.has(path))
    );
  });
}
