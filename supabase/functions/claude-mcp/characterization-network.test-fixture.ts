// Fake network for handler.characterization.test.ts: answers Supabase REST calls
// from the scenario's data, answers the Anthropic routine fire from the
// scenario, and records every outbound request.

export interface Fire {
  s: number;
  b: unknown;
}

export interface Scenario {
  env: Record<string, string>;
  data: Record<string, unknown>;
  fire?: Fire;
  fail?: Array<string>;
  rpc?: Record<string, unknown>;
  bearer?: string | null;
  method?: string;
  raw?: string;
}

export const ENV_KEYS = [
  "CLAUDE_ROUTINE_ID",
  "CLAUDE_ROUTINE_TOKEN",
  "CLAUDE_DEV_ROUTINE_ID",
  "CLAUDE_DEV_ROUTINE_TOKEN",
  "CLAUDE_DEFAULT_TENANT_ID",
  "CLAUDE_MCP_BEARER",
];

const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), {
    status,
    headers: { "content-type": "application/json" },
  });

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
    if (u.host === "api.anthropic.com") {
      const r = sc.fire ?? {
        s: 200,
        b: { claude_code_session_url: "https://claude.ai/code/s1" },
      };
      const body = typeof r.b === "string" ? r.b : JSON.stringify(r.b);
      return new Response(body, { status: r.s });
    }
    if (u.host !== "sb.test") {
      return json({});
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
    if (sc.fail?.includes(key)) {
      return json({ message: "boom" }, 400);
    }
    let d = sc.data[key];
    if (d === undefined) {
      d = [];
    }
    if (single) {
      const v = Array.isArray(d) ? (d[0] ?? null) : d;
      return v === null ? json(null, 406) : json(v);
    }
    return json(d);
  };
}
