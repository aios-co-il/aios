import { supabase } from "@/integrations/supabase/client";
import { PERSONA_SKIN_SLUGS } from "../../../../supabase/functions/_shared/carmen/persona-skins.ts";

/** A picture offered for a new character: its stored path and a link to show it. */
export interface PictureOption {
  path: string;
  url: string;
}

/** How many role skins a character gets (carmen-persona-image makes one per role). */
export const PERSONA_SKIN_COUNT = PERSONA_SKIN_SLUGS.length;

/** When this browser last asked for a character's skins, so its list refreshes while they arrive. */
const skinRequests = new Map<string, number>();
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
    throw new Error(await errorText(error, "יצירת התמונה נכשלה"));
  }
  return (data as { options: Array<PictureOption> }).options;
}

/** Starts making the character's role skins from its picture; they arrive over a few minutes. */
export async function requestPersonaSkins(
  tenantId: string,
  personaId: string,
): Promise<void> {
  const { error } = await supabase.functions.invoke("carmen-persona-image", {
    body: { action: "skins", tenantId, personaId },
  });
  if (error) {
    throw new Error(await errorText(error, "יצירת הסקינים נכשלה"));
  }
  skinRequests.set(personaId, Date.now());
}

/** Whether skins this browser asked for may still be arriving. */
export function skinsArriving(personaIds: Array<string>): boolean {
  const since = Date.now() - SKIN_RUN_MS;
  return personaIds.some((id) => (skinRequests.get(id) ?? 0) > since);
}

/** The function's own message (a cap, a bad description), else the fallback. */
async function errorText(error: unknown, fallback: string): Promise<string> {
  const response =
    error && typeof error === "object" && "context" in error
      ? (error as { context: unknown }).context
      : null;
  if (response instanceof Response) {
    const body = await response.json().catch(() => null);
    if (body && typeof body.error === "string") {
      return body.error;
    }
  }
  return fallback;
}
