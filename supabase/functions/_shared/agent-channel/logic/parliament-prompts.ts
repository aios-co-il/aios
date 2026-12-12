// Parliament prompts: the round-2 critique and Carmen's synthesis.

import type { ChannelProvider } from "../types.ts";
import type { ParliamentState } from "./parliament-state.ts";

export function otherSeatAnswers(
  state: ParliamentState,
  provider: ChannelProvider,
): string {
  return Object.values(state.seats)
    .filter((s) => s.provider !== provider && s.round1)
    .map((s) => `### ${s.provider}\n${s.round1}`)
    .join("\n\n");
}

export function buildReviewPrompt(
  state: ParliamentState,
  provider: ChannelProvider,
): string {
  const own = state.seats[provider]?.round1 || "";
  const others =
    otherSeatAnswers(state, provider) || "(no other answers arrived)";
  return (
    `PARLIAMENT ROUND 2 of ${state.max_rounds} — critique.\n` +
    `Topic:\n${state.topic}\n\n` +
    `Your round-1 answer:\n${own}\n\n` +
    `Other participants' round-1 answers:\n${others}\n\n` +
    `Point out mistakes, risks, and missing pieces. Be specific. Do not start another parliament. ` +
    `You are read-only: no PRs, no prod writes, no deployments.`
  );
}

export function buildSynthesisPrompt(state: ParliamentState): string {
  const blocks = Object.values(state.seats).map((s) => {
    const r1 = s.round1 ? s.round1.slice(0, 800) : "(no answer)";
    const r2 = s.round2 ? `\nCritique: ${s.round2.slice(0, 400)}` : "";
    return `${s.provider}: ${r1}${r2}`;
  });
  return (
    `You are Carmen. Synthesize a SHORT answer for David — max 3 lines, Hebrew, fun and direct.\n` +
    `Format exactly:\n` +
    `החלטה: <one line>\n` +
    `מחלוקת: <one line or "אין">\n` +
    `המשך: <one action>\n\n` +
    `Topic: ${state.topic}\n\n${blocks.join("\n\n")}`
  );
}
