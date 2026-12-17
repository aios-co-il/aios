// Fake network for handler.characterization.test.ts: answers Meta Graph and
// Supabase REST/storage calls from the current scenario and records every
// outbound request.

export interface GraphAnswer {
  s?: number;
  b: unknown;
}

export interface Scenario {
  body?: Record<string, unknown>;
  data: Record<string, unknown>;
  graphGet: (path: string) => GraphAnswer;
  graphPost: (path: string, n: number) => GraphAnswer;
  noAuth?: boolean;
  noSign?: boolean;
  raw?: string;
  options?: boolean;
}

const json = (v: unknown, s = 200) =>
  new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });

function bodyText(b: unknown): string | null {
  if (b == null) {
    return null;
  }
  if (typeof b === "string") {
    return b;
  }
  if (b instanceof FormData) {
    return JSON.stringify(
      [...b].map(([k, v]) => [
        k,
        typeof v === "string" ? v : `file:${(v as File).name}:${v.size}`,
      ]),
    );
  }
  return String(b);
}

function rest(sc: Scenario, u: URL, method: string, hdr: Headers): Response {
  if (u.pathname.startsWith("/storage/v1/object/sign/")) {
    return sc.noSign
      ? json({ error: "x" }, 400)
      : json({ signedURL: "/object/sign/carmen-media/p.jpg?token=t" });
  }
  if (u.pathname.startsWith("/storage/v1/object/")) {
    return new Response(new Uint8Array([1, 2, 3, 4]));
  }
  const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
  const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
  let d: unknown = sc.data[key];
  if (d === undefined) {
    d = [];
  }
  if (typeof d === "function") {
    d = d(u);
  }
  if (single) {
    const v = Array.isArray(d) ? (d[0] ?? null) : d;
    return v === null ? json(null, 406) : json(v);
  }
  return json(d);
}

/** A fetch that records each request and answers it from the current scenario. */
export function recordingFetch(
  scenario: () => Scenario,
  log: Array<unknown>,
): typeof fetch {
  let posts = 0;
  let last: Scenario | undefined;
  return (async (
    input: Parameters<typeof fetch>[0],
    init: RequestInit = {},
  ) => {
    const sc = scenario();
    if (sc !== last) {
      last = sc;
      posts = 0;
    }
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method =
      init.method ||
      (input instanceof Request ? input.method : undefined) ||
      "GET";
    const hdr = new Headers(
      init.headers || (input instanceof Request ? input.headers : undefined),
    );
    log.push({
      method,
      url: decodeURIComponent(url),
      body: bodyText(init.body ?? null),
      accept: hdr.get("accept"),
      prefer: hdr.get("prefer"),
    });
    const u = new URL(url);
    if (u.host === "graph.facebook.com") {
      const path = u.pathname.replace(/^\/v21\.0\//, "");
      const r =
        method === "POST" ? sc.graphPost(path, ++posts) : sc.graphGet(path);
      return json(r.b, r.s ?? 200);
    }
    if (u.host !== "sb.test") {
      return new Response(new Uint8Array([1, 2, 3]));
    }
    return rest(sc, u, method, hdr);
  }) as typeof fetch;
}
