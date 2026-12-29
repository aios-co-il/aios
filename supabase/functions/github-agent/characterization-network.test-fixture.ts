// Fake network for handler.characterization.test.ts: answers Supabase auth,
// REST and RPC calls from the scenario's data, OpenAI and GitHub from the
// scenario's answers, and records every outbound request.

export interface Answer {
  s: number;
  b: unknown;
}

export interface Scenario {
  env: Record<string, string>;
  data: Record<string, unknown>;
  user?: Answer;
  ai?: Answer;
  gh?: Record<string, Answer>;
  fail?: Array<string>;
  auth?: string | null;
  body?: unknown;
  raw?: string;
  method?: string;
  globalUser?: unknown;
}

export const ENV_KEYS = [
  "OPENAI_API_KEY",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GITHUB_REPO",
];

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

function github(sc: Scenario, method: string, path: string): Response {
  const kind = path.includes("/contents/")
    ? `${method} contents`
    : path.endsWith("/git/ref/heads/main")
      ? "GET ref"
      : path.endsWith("/git/refs")
        ? "POST refs"
        : path.endsWith("/pulls")
          ? "POST pulls"
          : `${method} other`;
  const found = sc.gh?.[kind];
  return found ? answer(found) : json({});
}

/** A fetch that records each request and answers it from the current scenario. */
export function recordingFetch(
  scenario: () => Scenario,
  log: Array<unknown>,
): typeof fetch {
  return async (input, init = {}) => {
    const sc = scenario();
    const request = input instanceof Request ? input : undefined;
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method = init.method || request?.method || "GET";
    const hdr = new Headers(init.headers || request?.headers);
    log.push({
      method,
      url: decodeURIComponent(url),
      body: init.body == null ? null : String(init.body),
      h: [...hdr].filter(([k]) => !["x-client-info", "user-agent"].includes(k)),
    });
    const u = new URL(url);
    if (u.host === "api.openai.com") {
      return answer(sc.ai ?? { s: 200, b: { choices: [] } });
    }
    if (u.host === "api.github.com") {
      return github(sc, method, u.pathname);
    }
    if (u.host !== "sb.test") {
      return json({});
    }
    if (u.pathname === "/auth/v1/user") {
      return answer(sc.user ?? { s: 401, b: { msg: "bad jwt" } });
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
    if (sc.fail?.includes(key)) {
      return json({ message: "boom", code: "XX000" }, 400);
    }
    const d = sc.data[key] ?? [];
    if (single) {
      const v = Array.isArray(d) ? (d[0] ?? null) : d;
      return v === null ? json(NO_ROWS, 406) : json(v);
    }
    return json(d);
  };
}
