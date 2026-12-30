import { RESERVE_TIMEOUT_MS } from "./limits.ts";

/** The project whose database keeps the lines' send times. */
export type PacingProject = { url: string; serviceRoleKey: string };

/**
 * Reserves the line's next send. Resolves with the milliseconds to wait for
 * it, or null when that is more than `maxWaitMs` and nothing was reserved.
 * Plain fetch, since this loads before every function and its clients.
 */
export async function reserveLineSend(
  project: PacingProject,
  fetchImpl: typeof fetch,
  lineKey: string,
  maxWaitMs: number,
): Promise<number | null> {
  const response = await fetchImpl(
    `${project.url}/rest/v1/rpc/reserve_unofficial_line_send`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: project.serviceRoleKey,
        Authorization: `Bearer ${project.serviceRoleKey}`,
      },
      body: JSON.stringify({ p_line_key: lineKey, p_max_wait_ms: maxWaitMs }),
      signal: AbortSignal.timeout(RESERVE_TIMEOUT_MS),
    },
  );
  const wait: unknown = await response.json().catch(() => undefined);
  if (!response.ok || (wait !== null && typeof wait !== "number")) {
    throw new Error(`reserve_unofficial_line_send answered ${response.status}`);
  }
  return wait;
}
