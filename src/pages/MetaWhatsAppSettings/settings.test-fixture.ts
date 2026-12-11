/** A scripted backend and Meta SDK for the official WhatsApp settings page's tests. */
export type AuthAnswer =
  | { data: Record<string, unknown> | null }
  | { httpError: Record<string, unknown> | null; status?: number }
  | { throws: string };

/** One flow's backend: answers per meta-whatsapp-auth action, in order; the last one repeats. */
export type SettingsScript = {
  auth?: Partial<Record<string, Array<AuthAnswer>>>;
  lines?: Array<Record<string, unknown>> | { error: string };
};

/** The backend's state for one flow. */
export const be = {
  script: {} as SettingsScript,
  calls: [] as Array<string>,
  seen: {} as Record<string, number>,
};

/** The fake Meta SDK: what it was loaded with and the pending login callback. */
export const fb = {
  loadError: null as string | null,
  missing: false,
  callback: null as null | ((response: Record<string, unknown>) => void),
};

/** Starts a flow with `script`. */
export function resetBe(script: SettingsScript): void {
  be.script = script;
  be.calls = [];
  be.seen = {};
  fb.loadError = null;
  fb.missing = false;
  fb.callback = null;
}

const CONFIG = {
  data: { app_id: "app-1", configuration_id: "cfg-1", graph_version: "v21.0" },
};

/** The fake `supabase.functions.invoke`, recording every call. */
export async function fakeInvoke(
  name: string,
  options: { body: Record<string, unknown> },
): Promise<{ data: unknown; error: unknown }> {
  be.calls.push(`${name} ${JSON.stringify(options.body)}`);
  const action = String(options.body.action);
  const answers = be.script.auth?.[action] ?? [
    action === "config" ? CONFIG : { data: {} },
  ];
  const n = be.seen[action] ?? 0;
  be.seen[action] = n + 1;
  const answer = answers[Math.min(n, answers.length - 1)];
  if ("throws" in answer) {
    throw new Error(answer.throws);
  }
  if ("httpError" in answer) {
    const context = new Response(
      answer.httpError === null ? "not json" : JSON.stringify(answer.httpError),
      { status: answer.status ?? 400 },
    );
    return {
      data: null,
      error: Object.assign(new Error("Edge Function returned a non-2xx"), {
        context,
      }),
    };
  }
  return { data: answer.data, error: null };
}

/** The fake `supabase.from`, recording the query and answering with the script's lines. */
export function fakeFrom(table: string) {
  const parts = [`from ${table}`];
  const chain = {
    select(columns: string) {
      parts.push(`select ${columns}`);
      return chain;
    },
    eq(column: string, value: unknown) {
      parts.push(`eq ${column}=${String(value)}`);
      return chain;
    },
    async order(column: string) {
      parts.push(`order ${column}`);
      be.calls.push(parts.join(" "));
      const lines = be.script.lines ?? [];
      return Array.isArray(lines)
        ? { data: lines, error: null }
        : { data: null, error: new Error(lines.error) };
    },
  };
  return chain;
}

/** The fake `loadFacebookSdk`: installs a recording `window.FB` unless told not to. */
export async function fakeLoadSdk(appId: string, version: string) {
  be.calls.push(`load sdk ${appId} ${version}`);
  if (fb.loadError) {
    throw new Error(fb.loadError);
  }
  const win = window as unknown as { FB?: unknown };
  win.FB = fb.missing
    ? undefined
    : {
        login: (
          callback: (response: Record<string, unknown>) => void,
          options: unknown,
        ) => {
          be.calls.push(`fb login ${JSON.stringify(options)}`);
          fb.callback = callback;
        },
      };
}
