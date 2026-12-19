import type { CarmenAutomationConfig } from "../../carmen-config.ts";
import type { DbClient } from "../../supabase-clients.ts";
import { DEFAULT_ASSISTANT_NAME } from "../assistant-name.ts";
import type { PersonaProfile } from "../personas.ts";
import { callWordsOf } from "../persona-runtime.ts";
import { findCarmenAgent } from "./find-carmen-agent.ts";
import { HB, HE, escapeRegExp } from "./call-words.ts";

// Voice transcription (Whisper) spells the wake-word "כרמן" inconsistently:
// "קרמן" (kuf↔kaf), "כארמן"/"קארמן" (with an alef). Also accept "לילו" as a
// whole word so both names trigger the assistant everywhere (T1c).
export const CARMEN_NAME_VARIANT_RE = new RegExp(
  `(?:[כק]א?רמן|${HB}לילו${HE})`,
  "u",
);

// Resolve the configured trigger keyword(s). Supports a single `trigger_keyword`
// (legacy) or a `trigger_keywords` array (multiple wake-words), defaulting to
// DEFAULT_ASSISTANT_NAME.
// `persona` carries the call words of characters the org's members picked
// (AIO-570); they call Carmen too, after the automation's own keywords, but only
// on an automation that runs Carmen (see carmenPersonaWords).
export function resolveTriggerKeywords(
  cfg: CarmenAutomationConfig,
  persona?: PersonaTrigger,
): Array<string> {
  const list =
    Array.isArray(cfg?.trigger_keywords) && cfg.trigger_keywords.length
      ? cfg.trigger_keywords
      : [cfg?.trigger_keyword || DEFAULT_ASSISTANT_NAME];
  const out = list
    .map((k) =>
      String(k || "")
        .trim()
        .toLowerCase(),
    )
    .filter(Boolean);
  const own = out.length ? out : [DEFAULT_ASSISTANT_NAME];
  return [...new Set([...own, ...carmenPersonaWords(cfg, own, persona)])];
}

/** The line owner's call words, and Carmen's agent id to tell her automations apart. */
export interface PersonaTrigger {
  words: Array<string>;
  carmenAgentId: string | null;
}

// A character's call words reach only an automation that runs Carmen: one with
// no agent_id (the default Carmen), Carmen's own agent, or one called by Carmen's
// name. An automation for another agent (Claude, Manus) keeps only its own keywords.
function carmenPersonaWords(
  cfg: CarmenAutomationConfig,
  ownKeywords: Array<string>,
  persona?: PersonaTrigger,
): Array<string> {
  if (!persona?.words.length) {
    return [];
  }
  const runsCarmen =
    !cfg?.agent_id ||
    cfg.agent_id === persona.carmenAgentId ||
    ownKeywords.some((keyword) => CARMEN_NAME_VARIANT_RE.test(keyword));
  return runsCarmen ? persona.words : [];
}

// The call words of the line's character, and Carmen's agent id (looked up
// only when there are call words to place): a personal line's owner's pick
// (AIO-576) or the organization's character on its main line (AIO-654).
export async function loadPersonaTrigger(
  supabase: DbClient,
  tenantId: string,
  linePersona: PersonaProfile | null,
): Promise<PersonaTrigger> {
  const words = callWordsOf(linePersona);
  const carmenAgentId = words.length
    ? ((await findCarmenAgent(supabase, tenantId))?.id ?? null)
    : null;
  return { words, carmenAgentId };
}

// True when a configured wake-word (or a Whisper spelling variant of "כרמן") appears
// as a DIRECT ADDRESS — within the first 80 characters of the message after stripping
// the 🎤 voice-transcript prefix. A keyword that appears only mid-message or at the
// end is an incidental mention ("...Carmen said that..."), not an invocation.
export function messageHasTrigger(
  normalizedMsg: string,
  triggerKeywords: Array<string>,
  persona?: PersonaTrigger,
): boolean {
  const msgContent = normalizedMsg.replace(/^\s*🎤\s*/, "").trim();
  const prefix = msgContent.slice(0, 80);
  if (triggerKeywords.some((k) => keywordInPrefix(prefix, k, persona))) {
    return true;
  }
  return CARMEN_NAME_VARIANT_RE.test(prefix);
}

// An automation's own keyword matches anywhere in the prefix, as before. A
// character's call word must stand as a whole word, so "מיני" never matches
// inside "מינימום" (AIO-576).
export function keywordInPrefix(
  prefix: string,
  keyword: string,
  persona?: PersonaTrigger,
): boolean {
  if (!persona?.words.includes(keyword)) {
    return prefix.includes(keyword);
  }
  return new RegExp(`${HB}${escapeRegExp(keyword)}${HE}`, "u").test(prefix);
}

// The call word that called Carmen: the one that opens the message before any
// of the automation's own keywords, inside the 80-character address window.
// Null when an own keyword (or nothing) came first.
export function invokingCallWord(
  content: string,
  triggerKeywords: Array<string>,
  ownKeywords: Array<string>,
): string | null {
  const prefix = content.slice(0, 80).toLowerCase();
  let first: { word: string; index: number; own: boolean } | null = null;
  for (const word of triggerKeywords) {
    const index = prefix.indexOf(word);
    if (index >= 0 && (!first || index < first.index)) {
      first = { word, index, own: ownKeywords.includes(word) };
    }
  }
  return first && !first.own ? first.word : null;
}

// A picked character's call word is removed only where it called Carmen (the
// 80-character direct-address window); a later mention stays in the request.
export function withoutInvokingCallWord(content: string, word: RegExp): string {
  const match = word.exec(content);
  if (!match || match.index >= 80) {
    return content;
  }
  return (
    content.slice(0, match.index) + content.slice(match.index + match[0].length)
  );
}
