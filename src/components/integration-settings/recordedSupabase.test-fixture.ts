import { createClient } from "@supabase/supabase-js";

/** One request the page sent, with the parts a characterization test compares. */
export interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

/** What the fake backend answers for one request. */
export interface RecordedReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Answers a request; returning nothing answers 200 with an empty list. */
export type Responder = (
  request: RecordedRequest,
) => RecordedReply | undefined | void;

/** Shared state a test file resets in beforeEach. */
export interface RecordedBackend {
  requests: Array<RecordedRequest>;
  respond: Responder;
}

/** Clear recorded requests and restore the default answer. */
export function resetRecordedBackend(backend: RecordedBackend): void {
  backend.requests = [];
  backend.respond = () => undefined;
}

/** Parse a request body as JSON when it is JSON, else keep the text. */
function parseBody(text: string): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** A real supabase-js client whose network goes to the recorded backend. */
export function createRecordedSupabase(backend: RecordedBackend) {
  /** Record the request and answer it from the backend's responder. */
  async function recordedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const recorded: RecordedRequest = {
      method: request.method,
      path: decodeURIComponent(url.pathname + url.search),
      body: parseBody(await request.text()),
    };
    backend.requests.push(recorded);
    const reply = backend.respond(recorded) ?? {};
    return new Response(JSON.stringify(reply.body ?? []), {
      status: reply.status ?? 200,
      headers: { "content-type": "application/json", ...reply.headers },
    });
  }

  return createClient("https://example.com", "test-key", {
    global: { fetch: recordedFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
