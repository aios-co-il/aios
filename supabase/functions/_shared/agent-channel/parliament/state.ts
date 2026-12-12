import type { ParliamentState } from "../logic.ts";

/** The parliament state stored on a run, or null when it has none. */
export function stateFromRun(run: {
  context?: unknown;
}): ParliamentState | null {
  const ctx = (
    run.context && typeof run.context === "object" ? run.context : {}
  ) as Record<string, unknown>;
  const raw = ctx.parliament as ParliamentState | undefined;
  if (!raw || typeof raw !== "object") {
    return null;
  }
  if (!raw.seats || !raw.status) {
    return null;
  }
  return raw;
}
