// Fake network for handler.characterization.test.ts: answers Supabase REST
// calls from the scenario's data and records every outbound request.

export interface Scenario {
  env: Record<string, string>;
  data: Record<string, unknown>;
  fail?: Array<string>;
  rpc?: Record<string, unknown>;
  bearer?: string | null;
  method?: string;
  path?: string;
  headers?: Record<string, string>;
  raw?: string;
}

export const ENV_KEYS = [
  "COLLABORATION_MCP_BEARER",
  "CURSOR_MCP_BEARER",
  "GROK_MCP_BEARER",
  "CARMEN_MCP_BEARER",
  "COLLABORATION_DEFAULT_TENANT_ID",
  "CURSOR_DEFAULT_TENANT_ID",
];

const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), {
    status,
    headers: { "content-type": "application/json" },
  });

const NO_ROWS = {
  code: "PGRST116",
  details: "The result contains 0 rows",
  hint: null,
  message: "JSON object requested, multiple (or no) rows returned",
};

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
    if (u.host !== "sb.test") {
      return json({});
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
