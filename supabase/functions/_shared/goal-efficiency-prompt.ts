import type { GoalResourceMetrics } from "./goal-efficiency-review.ts";

/** Asks whether an iteration of a goal used its resources well. */
export function efficiencyPrompt(
  metrics: GoalResourceMetrics,
  goalTitle: string,
): string {
  return `You are Carmen's resource-efficiency reviewer for an autonomous goal loop.
Analyze these metrics after one iteration and reply JSON only:
{
  "efficient": boolean,
  "score": 0-100,
  "issues": ["..."],
  "optimizations": ["..."],
  "send_to_cursor": boolean,
  "cursor_instruction": "optional concrete instruction to Cursor to refactor/optimize code or workflow — only if technical optimization is needed"
}
Rules:
- send_to_cursor=true only when a concrete code/tooling change would materially reduce waste (duplicate agents, redundant calls, batching opportunities).
- cursor_instruction must be self-contained and actionable.
- Prefer batching, reuse, fewer round-trips, shared utilities.
Goal: ${goalTitle}
Metrics: ${JSON.stringify(metrics, null, 2)}`;
}
