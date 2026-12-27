import { BUILTIN_PERSONAS } from "../../carmen/personas.ts";
import { escapeRegExp } from "../../carmen/whatsapp-session/call-words.ts";
import { VOICE_NOTE_TERMS } from "../voice-note-hints.ts";

/** Words a weak model swaps for one another or misspells, though they were heard right. */
const EVERYDAY_TERMS = ["וואטסאפ", "WhatsApp", "זום", "Zoom"];

/** What is spelled right in every org: the assistants' names and the terms the team says most. */
const FIXED_WORDS = [
  ...Object.values(BUILTIN_PERSONAS).flatMap((persona) => persona.callWords),
  ...VOICE_NOTE_TERMS,
  ...EVERYDAY_TERMS,
];

/** The fixed words and then the org's own names, each once. */
export function knownWords(orgNames: Array<string> = []): Array<string> {
  const words = [...FIXED_WORDS, ...orgNames].map((word) => word.trim());
  return [...new Set(words)].filter((word) => word.length > 1);
}

/** Whether every known word that was written still stands in the corrected text, as many times. */
export function keepsKnownWords(
  written: string,
  corrected: string,
  words: Array<string>,
): boolean {
  return words.every((word) => {
    const said = timesSaid(written, word);
    return said === 0 || timesSaid(corrected, word) >= said;
  });
}

/** How often a word stands on its own in a text, also behind Hebrew prefixes ("ולילו", "ב-AIOS"). */
function timesSaid(text: string, word: string): number {
  const alone = new RegExp(
    `(?<![\\p{L}\\p{N}])[ובלהמשכ]{0,3}-?${escapeRegExp(word)}(?![\\p{L}\\p{N}])`,
    "giu",
  );
  return text.match(alone)?.length ?? 0;
}
