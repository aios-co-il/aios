import type { FastLaneRequest } from "./request.ts";
import type { Emit } from "../run/emit.ts";
import {
  answerFast,
  type FastAnswer,
  HOLD_CHARS_BEFORE_CLAUDE,
} from "./answer.ts";
import type { Labelled } from "./target.ts";

/** What the chat shows while the full brain takes a turn the fast model handed over. */
const ON_IT = "רגע, אני על זה.\n\n";

/**
 * What the chat gets when the fast model hands a turn over. Words it already showed stay, and
 * what follows starts on its own paragraph. With nothing shown yet she says she is on it, so
 * the chat flows on as one conversation; before a Claude she says nothing, because the
 * hand-off itself shows her at work.
 */
export function handOverWords(
  answer: Extract<FastAnswer, { kind: "escalate" }>,
  beforeClaude = false,
): string | null {
  if (answer.shown) {
    return "\n\n";
  }
  return answer.reason === "handed_over" && !beforeClaude ? ON_IT : null;
}

/**
 * Asks the fast models in order. One that refuses the call (no credit, bad key) before showing
 * any text gives way to the next; any other outcome is the turn's answer.
 */
export async function askInOrder(
  targets: Array<Labelled>,
  instructions: string,
  turn: FastLaneRequest,
  emit: Emit,
): Promise<{ target: Labelled; answer: FastAnswer }> {
  let target = targets[0];
  let answer = await ask(target, instructions, turn, emit);
  for (const next of targets.slice(1)) {
    if (!refused(answer)) {
      break;
    }
    console.warn(
      `[AGENT] fast lane ${target.label} failed (${answer.kind === "escalate" ? answer.reason : ""}), trying ${next.label}`,
    );
    target = next;
    answer = await ask(target, instructions, turn, emit);
  }
  return { target, answer };
}

function refused(answer: FastAnswer): boolean {
  return (
    answer.kind === "escalate" &&
    !answer.shown &&
    answer.reason.startsWith("http_")
  );
}

function ask(
  target: Labelled,
  instructions: string,
  turn: FastLaneRequest,
  emit: Emit,
): Promise<FastAnswer> {
  return answerFast({
    target,
    instructions,
    history: turn.history,
    message: turn.message,
    onText: (content) => emit?.({ type: "token", content }),
    spotify: Boolean(turn.onSpotify),
    holdChars: turn.beforeClaude ? HOLD_CHARS_BEFORE_CLAUDE : undefined,
  });
}
