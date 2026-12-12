// Fake network for direct.characterization.test.ts: answers Supabase REST
// from the scenario's rows (writes echo their body with an id), the Cursor,
// Claude routine, ChatGPT workspace and Grok webhook APIs from the scenario's
// answers, and records every outbound request.
// deno-lint-ignore-file no-explicit-any

export interface Answer {
  s: number;
  b: unknown;
}

export interface Scenario {
  fn: string;
  provider: string;
  extraPrompt?: string;
  parliament?: { runId: string; round: number };
  options?: Record<string, unknown>;
  ctx: Record<string, unknown>;
  env: Record<string, string>;
  rows: Record<string, unknown>;
  answers: Record<string, Array<Answer>>;
  fail: Array<string>;
}

function json(v: unknown, status = 200): Response {
  return new Response(JSON.stringify(v), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const NO_ROWS = {
  code: "PGRST116",
  details: "The result contains 0 rows",
  hint: null,
  message: "JSON object requested, multiple (or no) rows returned",
};

function answer(a: Answer): Response {
  const body = typeof a.b === "string" ? a.b : JSON.stringify(a.b);
  return new Response(body, { status: a.s });
}

/** Which scripted answer list an outbound API call reads from. */
function apiKind(u: URL, method: string): string {
  if (u.host === "api.cursor.com") {
    return u.pathname.endsWith("/runs") ? "cursor-runs" : `cursor-${method}`;
  }
  if (u.host === "api.anthropic.com") {
    return "claude";
  }
  if (u.host === "api.chatgpt.com") {
    return "workspace";
  }
  if (u.host === "grok.test") {
    return "grok";
  }
  return "other";
}

function rest(sc: Scenario, method: string, u: URL, hdr: Headers, body: any) {
  const table = u.pathname.replace("/rest/v1/", "");
  const key = `${method} ${table}`;
  if (sc.fail.includes(key)) {
    return json({ message: `boom ${key}`, code: "XX000" }, 400);
  }
  const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
  let rows: any;
  if (method === "GET") {
    rows = sc.rows[key] ?? [];
  } else if (method === "DELETE") {
    rows = [];
  } else {
    const parsed = body ? JSON.parse(body) : {};
    const one = Array.isArray(parsed) ? parsed[0] : parsed;
    rows = [{ id: `${table}-row`, ...(sc.rows[key] as object), ...one }];
  }
  if (single) {
    const v = Array.isArray(rows) ? (rows[0] ?? null) : rows;
    return v === null ? json(NO_ROWS, 406) : json(v);
  }
  return json(rows);
}

/** A fetch that records each request and answers it from the current scenario. */
export function recordingFetch(
  scenario: () => Scenario,
  log: Array<unknown>,
): typeof fetch {
  const used: Record<string, number> = {};
  return (async (input: any, init: any = {}) => {
    const sc = scenario();
    const url = typeof input === "string" ? input : input.url;
    const method = init.method || input.method || "GET";
    const hdr = new Headers(init.headers || input.headers);
    const body = init.body == null ? null : String(init.body);
    log.push({
      method,
      url: decodeURIComponent(url),
      body,
      h: [...hdr].filter(([k]) => !["x-client-info", "user-agent"].includes(k)),
    });
    const u = new URL(url);
    if (u.host === "sb.test") {
      return rest(sc, method, u, hdr, body);
    }
    const kind = apiKind(u, method);
    const list = sc.answers[kind] ?? [];
    const n = used[kind] ?? 0;
    used[kind] = n + 1;
    const a = list[Math.min(n, list.length - 1)];
    return a ? answer(a) : json({});
  }) as typeof fetch;
}
