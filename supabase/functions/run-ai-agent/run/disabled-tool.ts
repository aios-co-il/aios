import type { RunState } from "./state.ts";

/** Whether the agent's settings turn this tool off (disabled_tools). */
export function isToolDisabled(
  run: Pick<RunState, "agent">,
  toolName: string,
): boolean {
  return (run.agent.disabled_tools || []).includes(toolName);
}

/** The tool result Carmen gets when she calls a tool her settings turn off. */
export function disabledToolRefusal() {
  return {
    error: "tool_disabled",
    message: "הכלי הזה כבוי בהגדרות הסוכן. עני בלעדיו.",
  };
}
