/** The voices a WhatsApp voice note speaks, and how a person names one ("דלית", "Cedar"). */
import { ELEVENLABS_VOICES } from "./elevenlabs-voices.ts";
import { OPENAI_VOICES } from "./voice-choice.ts";

/** A voice as a picker or a tool answer shows it. */
export type NamedVoice = { id: string; label: string };

/** Every named voice, the Hebrew ElevenLabs ones first. */
export const VOICE_NOTE_VOICES: ReadonlyArray<NamedVoice> = [
  ...ELEVENLABS_VOICES,
  ...OPENAI_VOICES,
].map(({ id, label }) => ({ id, label }));

/** The voice with this id, label or the name its label opens with; undefined for anything else. */
export function voiceByNameOrId(text: string): NamedVoice | undefined {
  const wanted = text.trim().toLowerCase();
  return VOICE_NOTE_VOICES.find(
    ({ id, label }) =>
      id === wanted ||
      label.toLowerCase() === wanted ||
      nameOf(label) === wanted,
  );
}

/** A label's name, before its dash: "דלית" of "דלית – טבעית וקלילה". */
function nameOf(label: string): string {
  return label.split(/[–—]/)[0].trim().toLowerCase();
}
