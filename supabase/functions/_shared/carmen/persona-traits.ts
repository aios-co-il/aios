/**
 * What sets a built-in character apart beyond its profile: its default voice and its
 * Hebrew gender. Dependency-free so the app imports the same rules.
 */
import { type BuiltinPersonaKey, isBuiltinPersonaKey } from "./personas.ts";

/**
 * The live-conversation voice a built-in speaks in until the user picks one
 * (a `voice-list.ts` id); a character without one uses the org's configured voice.
 * לילו speaks in Dalit, the ElevenLabs voice she chose.
 */
const BUILTIN_VOICES: Partial<Record<BuiltinPersonaKey, string>> = {
  lilo: "dalit",
};

/** A picked character's own default voice, or null for the org's configured voice. */
export function personaDefaultVoice(
  key: string | null | undefined,
): string | null {
  return isBuiltinPersonaKey(key) ? (BUILTIN_VOICES[key] ?? null) : null;
}

/**
 * Whether a character speaks in the feminine whatever the user's Mini Me set:
 * לילו and זומי are women even in the Mini Me look, which otherwise follows the set.
 */
export function alwaysFeminine(key: string | null | undefined): boolean {
  return key === "lilo" || key === "zumi";
}
