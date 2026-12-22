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

/** Reads one answer; uses the last extras marker block with valid JSON. */
export function splitClaudeSummaryAnswer(answer: string): ClaudeSummaryAnswer {
  const trimmed = answer.trim();
  let searchEnd = answer.length;

  while (searchEnd > 0) {
    const at = answer.lastIndexOf(EXTRAS_MARKER, searchEnd - 1);
    if (at < 0) {
      break;
    }
    const summary = answer.slice(0, at).trim();
    const json = extrasJsonSlice(answer, at);
    try {
      const extras = parseSummaryExtras(JSON.parse(json));
      if (!summary) {
        searchEnd = at;
        continue;
      }
      return { summary, extras };
    } catch {
      if (looksLikeExtrasPayload(json)) {
        const before = answer.slice(0, at).trim();
        if (before) {
          return { summary: before, extras: null };
        }
      }
      searchEnd = at;
    }
  }

  return { summary: trimmed, extras: null };
}

function looksLikeExtrasPayload(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("```");
}

function extrasJsonSlice(answer: string, markerAt: number): string {
  return answer
    .slice(markerAt + EXTRAS_MARKER.length)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
}
