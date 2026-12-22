/** A scripted model and a run for the digest tests. */
import { RoundBudget } from "../../budget.ts";
import type { AskModel } from "./ask-model.ts";

const now = new Date("2026-11-01T17:30:00Z");

/** Ports with a scripted model. */
export function ports(text: string | null) {
  const prompts: Array<string> = [];
  const ask: AskModel = (prompt) => {
    prompts.push(prompt);
    return Promise.resolve({ text, costUsd: 0.002 });
  };
  return { ports: { ask }, prompts };
}

/** A run with `apiCalls` calls left. */
export const run = (apiCalls = 10) => ({
  budget: RoundBudget.create(60_000, apiCalls),
  now,
});
