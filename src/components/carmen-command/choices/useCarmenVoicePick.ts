import { useCallback, useEffect, useRef } from "react";
import { type CarmenVoice, toCarmenVoice } from "../carmenVoices";
import { clearLegacyVoice, readLegacyVoice } from "./legacyVoiceAdoption";
import { useCarmenChoices } from "./useCarmenChoices";
import { useActivePersona } from "@/components/carmen/personas/useActivePersona";
import { personaDefaultVoice } from "../../../../supabase/functions/_shared/carmen/persona-traits";

/**
 * The voice the user picked for Carmen's live conversation, from their stored
 * picks, and the write that changes it. With no pick (or a stored id this app
 * does not know) the picked character's own voice speaks (לילו's Dalit), else
 * Carmen's configured voice. `saveVoice` stores a pick and returns the voice
 * that then speaks, so a live session restarts in it (null: the org's voice).
 */
export function useCarmenVoicePick(tenantId: string | null) {
  const { voice, answered, saveVoice } = useCarmenChoices(tenantId);
  const persona = useActivePersona();

  // Moves a voice picked before picks were stored per user onto the user's
  // row, once, so nobody's voice resets. The row wins: the device's old voice
  // is adopted only while the row has none, and the old key is dropped either
  // way, so a later "Carmen's default" pick is not undone by it. One attempt
  // per mount: a refused save keeps the old key for the next open.
  // Remove with AIO-658.
  const legacyHandledRef = useRef(false);
  useEffect(() => {
    if (!answered || legacyHandledRef.current) {
      return;
    }

    legacyHandledRef.current = true;
    const legacyVoice = voice ? null : toCarmenVoice(readLegacyVoice());
    if (legacyVoice) {
      saveVoice(legacyVoice, { onSuccess: clearLegacyVoice });
    } else {
      clearLegacyVoice();
    }
  }, [answered, voice, saveVoice]);

  // Until the server answers, a device that still holds its old voice speaks
  // it, so a slow or failed read does not fall to Carmen's default voice.
  const heldVoice = voice ?? (answered ? null : readLegacyVoice());
  const personaVoice = toCarmenVoice(personaDefaultVoice(persona?.key));
  const pickVoice = useCallback(
    (next: CarmenVoice | null): CarmenVoice | null => {
      saveVoice(next);
      return next ?? personaVoice;
    },
    [saveVoice, personaVoice],
  );
  return {
    voice: toCarmenVoice(heldVoice) ?? personaVoice,
    saveVoice: pickVoice,
  };
}
