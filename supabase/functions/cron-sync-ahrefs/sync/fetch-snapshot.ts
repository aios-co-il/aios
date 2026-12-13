import type { CronState } from "../context.ts";

/** fetch-ahrefs-snapshot's answer, as far as the cron reads it. */
export type SnapshotAnswer = {
  ok: boolean;
  statusText: string;
  // deno-lint-ignore no-explicit-any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the callee's JSON, read field by field
  json: any;
};

/** Asks fetch-ahrefs-snapshot for the client's snapshot of `domain`. */
export async function fetchSnapshot(
  state: CronState,
  clientId: string,
  domain: string,
  settings: Record<string, unknown>,
): Promise<SnapshotAnswer> {
  const fetchRes = await fetch(
    `${state.supabaseUrl}/functions/v1/fetch-ahrefs-snapshot`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.serviceKey}`,
        apikey: state.serviceKey,
      },
      body: JSON.stringify({
        clientId,
        domain,
        country: (settings.country as string) || "il",
        ...(settings.ahrefs_project_id
          ? { projectId: settings.ahrefs_project_id }
          : {}),
        ...(settings.ahrefs_mode ? { mode: settings.ahrefs_mode } : {}),
        ...(settings.ahrefs_protocol
          ? { protocol: settings.ahrefs_protocol }
          : {}),
      }),
    },
  );
  const json = await fetchRes.json().catch(() => ({}));
  return { ok: fetchRes.ok, statusText: fetchRes.statusText, json };
}
