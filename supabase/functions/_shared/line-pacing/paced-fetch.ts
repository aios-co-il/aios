// fetch that keeps a random gap between two messages of the same unofficial
// WhatsApp line, whichever function sends them.
import { MAX_LINE_WAIT_MS, WAIT_BUDGET_MS, WAIT_WINDOW_MS } from "./limits.ts";
import { pacedLineKey } from "./paced-line.ts";

export type PacedFetchDeps = {
  fetch: typeof fetch;
  /** The milliseconds to wait, or null when more than `maxWaitMs`. */
  reserve(lineKey: string, maxWaitMs: number): Promise<number | null>;
  sleep(ms: number, signal?: AbortSignal | null): Promise<void>;
  now(): number;
};

/** Wraps fetch: a message waits for its line's turn, any other call passes through. */
export function createPacedFetch(deps: PacedFetchDeps): typeof fetch {
  const budget = createWaitBudget(deps.now);

  return async (input, init) => {
    const request = input instanceof Request ? input : null;
    const lineKey = pacedLineKey(
      request ? request.url : String(input),
      init?.method ?? request?.method ?? "GET",
    );
    if (!lineKey) {
      return deps.fetch(input, init);
    }
    const waitMs = await lineWait(deps, lineKey, budget.left());
    if (waitMs > 0) {
      budget.spend(waitMs);
      await deps.sleep(waitMs, init?.signal ?? request?.signal);
    }
    return deps.fetch(input, init);
  };
}

/** The wait for the line; a line that can't be asked must not lose the message. */
async function lineWait(
  deps: PacedFetchDeps,
  lineKey: string,
  budgetMs: number,
): Promise<number> {
  try {
    const waitMs = await deps.reserve(
      lineKey,
      Math.min(MAX_LINE_WAIT_MS, budgetMs),
    );
    if (waitMs === null) {
      console.warn(`[line-pacing] ${lineKey} is busy; left to its own queue`);
    }
    return waitMs ?? 0;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.error(`[line-pacing] no gap kept for ${lineKey}: ${reason}`);

    return 0;
  }
}

/** Counts the waits of the last WAIT_WINDOW_MS against WAIT_BUDGET_MS. */
function createWaitBudget(now: () => number) {
  let waits: Array<{ at: number; ms: number }> = [];

  return {
    left(): number {
      waits = waits.filter((wait) => now() - wait.at < WAIT_WINDOW_MS);
      const spent = waits.reduce((sum, wait) => sum + wait.ms, 0);

      return Math.max(0, WAIT_BUDGET_MS - spent);
    },
    spend(ms: number): void {
      waits.push({ at: now(), ms });
    },
  };
}
