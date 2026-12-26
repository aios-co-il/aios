import type { FastLaneRequest } from "./request.ts";
import type { Emit } from "../run/emit.ts";
import { answerFast, type FastAnswer } from "./answer.ts";
import type { Labelled } from "./target.ts";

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
  });
}
