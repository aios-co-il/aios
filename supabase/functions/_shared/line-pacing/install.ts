import { createPacedFetch } from "./paced-fetch.ts";
import { reserveLineSend } from "./reserve.ts";

/** Wraps the global fetch, so no function can send from a line without its gap. */
export function installLinePacing(
  url: string | undefined,
  serviceRoleKey: string | undefined,
): boolean {
  if (!url || !serviceRoleKey) {
    console.error("[line-pacing] not installed: the project's key is missing");

    return false;
  }
  const nativeFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = createPacedFetch({
    fetch: nativeFetch,
    reserve: (lineKey, maxWaitMs) =>
      reserveLineSend({ url, serviceRoleKey }, nativeFetch, lineKey, maxWaitMs),
    sleep,
    now: Date.now,
  });

  return true;
}

/** Waits, or returns early when the caller gives up: its fetch then rejects. */
export function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    function done(): void {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });
}
