// A recorded network for webhook characterization tests: every fetch
// (PostgREST, the provider's API, other edge functions) is answered by a route
// and written to a log, so a refactor that keeps the log keeps the behaviour.
// Unlike _shared/client-send/served-handler.ts it keeps each call's query
// string, Prefer header and order, which a snapshot needs.

export type Call = {
  method: string;
  url: string;
  /** PostgREST's Prefer header: upsert, ignore-duplicates and return modes. */
  prefer: string | null;
  body: unknown;
};

/** Answers one request; undefined falls through to the next route. */
export type Route = (call: Call) => unknown | undefined;

export type RecordedNetwork = {
  calls: Array<Call>;
  restore(): void;
};

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

/**
 * Replaces global fetch with routes. A PostgREST read that asks for one object
 * gets the first row of the route's array, or PostgREST's "0 rows" error.
 * Timestamps in URLs and bodies are masked so the log is stable.
 */
export function recordNetwork(routes: Array<Route>): RecordedNetwork {
  const original = globalThis.fetch;
  const calls: Array<Call> = [];

  globalThis.fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const request = new Request(input, init);
    const text = request.body ? await request.text() : "";
    const call: Call = {
      method: request.method,
      url: decodeURIComponent(request.url).replace(ISO_TIME, "<time>"),
      prefer: request.headers.get("Prefer"),
      body: parseBody(text),
    };
    calls.push(call);

    const answer = answerFor(routes, call);
    if (answer instanceof Stalled) {
      return await untilAborted(request.signal);
    }
    return respond(answer, request.headers.get("Accept") ?? "");
  };

  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}

/** Matches a PostgREST call on one table (or rpc) and method. */
export function rest(
  method: string,
  table: string,
  answer: unknown | ((call: Call) => unknown),
  when: (call: Call) => boolean = () => true,
): Route {
  return (call) => {
    const path = new URL(call.url).pathname;
    if (call.method !== method || path !== `/rest/v1/${table}` || !when(call)) {
      return undefined;
    }
    return typeof answer === "function" ? answer(call) : answer;
  };
}

/** Matches any call whose URL contains `part`. */
export function external(part: string, answer: unknown): Route {
  return (call) => (call.url.includes(part) ? answer : undefined);
}

/**
 * Matches a Graph API call by method and the path after `base` (the host and
 * version the line's transport uses).
 */
export function graph(
  method: string,
  path: string,
  answer: unknown | ((call: Call) => unknown),
  base = "graph.facebook.com/v99.0/",
): Route {
  return (call) => {
    const at = call.url.indexOf(base);
    if (at < 0 || call.method !== method) {
      return undefined;
    }
    if (!call.url.slice(at + base.length).startsWith(path)) {
      return undefined;
    }
    return typeof answer === "function" ? answer(call) : answer;
  };
}

/** A response that is not 200 JSON. */
export class Status {
  constructor(
    readonly status: number,
    readonly body: unknown = {},
  ) {}
}

/** A call that never answers: it only ends when its caller aborts it. */
export class Stalled {}

/** A PostgREST count (`head: true`): no rows, the total in Content-Range. */
export function counted(total: number): () => Response {
  return () =>
    new Response(null, { headers: { "Content-Range": `*/${total}` } });
}

/** Rejects as fetch does once the request's signal aborts. */
function untilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });
}

/** Masks timestamps in a log entry's body. */
function parseBody(text: string): unknown {
  if (!text) {
    return null;
  }
  const masked = text.replace(ISO_TIME, "<time>");
  try {
    return JSON.parse(masked);
  } catch {
    return masked;
  }
}

/** The first route that answers; an unrouted read answers no rows. */
function answerFor(routes: Array<Route>, call: Call): unknown {
  for (const route of routes) {
    const answer = route(call);
    if (answer !== undefined) {
      return answer;
    }
  }
  return call.url.includes("/rest/v1/rpc/") ? null : [];
}

/** Builds the HTTP response PostgREST or the API would send. */
function respond(answer: unknown, accept: string): Response {
  if (answer instanceof Response) {
    return answer;
  }
  if (answer instanceof Status) {
    return Response.json(answer.body, { status: answer.status });
  }
  if (!accept.includes("vnd.pgrst.object")) {
    return Response.json(answer);
  }
  const rows = Array.isArray(answer) ? answer : [answer];
  if (rows.length === 0) {
    return Response.json(
      {
        code: "PGRST116",
        details: "The result contains 0 rows",
        hint: null,
        message: "JSON object requested, multiple (or no) rows returned",
      },
      { status: 406 },
    );
  }
  return Response.json(rows[0]);
}
