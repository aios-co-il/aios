/**
 * Splits the summary thread's answer (aios#1769) into the full summary and the short version
 * with the tasks, which the thread writes after EXTRAS_MARKER as JSON. Writing them in the same
 * answer keeps the Claude path free of any model call on AIOS's side. Pure.
 */
import { parseSummaryExtras, type SummaryExtras } from "./extras-parse.ts";

/** The line that separates the full summary from the extras JSON. */
export const EXTRAS_MARKER = "---extras---";

/** The full summary, and its extras or null when they are missing or not valid. */
export type ClaudeSummaryAnswer = {
  summary: string;
  extras: SummaryExtras | null;
};

/** Reads one answer; a missing or broken extras block leaves extras null. */
export function splitClaudeSummaryAnswer(answer: string): ClaudeSummaryAnswer {
  const at = answer.lastIndexOf(EXTRAS_MARKER);
  if (at < 0) {
    return { summary: answer.trim(), extras: null };
  }
  const summary = answer.slice(0, at).trim();
  const json = answer
    .slice(at + EXTRAS_MARKER.length)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return { summary, extras: parseSummaryExtras(JSON.parse(json)) };
  } catch {
    return { summary, extras: null };
  }
}
