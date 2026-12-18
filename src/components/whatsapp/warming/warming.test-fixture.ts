/** A scripted `meta-whatsapp-warm` backend for the warming panel's tests. */
export type WarmAnswer =
  | { data: Record<string, unknown> | null; error?: undefined }
  | { data: null; error: Error }
  | { throws: string };

/** What each action answers, in order; the last answer repeats. */
export type WarmScript = Partial<Record<string, Array<WarmAnswer>>>;

/** The backend's state for one flow. */
export const warm = {
  script: {} as WarmScript,
  calls: [] as Array<string>,
  seen: {} as Record<string, number>,
};

/** Starts a flow with `script`. */
export function resetWarm(script: WarmScript): void {
  warm.script = script;
  warm.calls = [];
  warm.seen = {};
}

/** The fake `supabase.functions.invoke`, recording every call. */
export async function fakeWarmInvoke(
  name: string,
  options: { body: Record<string, unknown> },
): Promise<{ data: unknown; error: unknown }> {
  warm.calls.push(`${name} ${JSON.stringify(options.body)}`);
  const action = String(options.body.action);
  const answers = warm.script[action] ?? [{ data: {} }];
  const n = warm.seen[action] ?? 0;
  warm.seen[action] = n + 1;
  const answer = answers[Math.min(n, answers.length - 1)];
  if ("throws" in answer) {
    throw new Error(answer.throws);
  }
  return { data: answer.data, error: answer.error ?? null };
}

/** Campaign rows covering each status and missing stats. */
export const CAMPAIGNS = [
  {
    id: "c-run",
    name: "רץ",
    status: "running",
    stats: { total: 9, sent: 3, failed: 1, opted_in: 2 },
  },
  { id: "c-draft", name: "טיוטה", status: "draft" },
  { id: "c-done", name: "הסתיים", status: "completed", stats: { sent: 4 } },
];
