// Characterization of google-calendar-auth's served handler: seeded requests
// (calendar-auth-scenarios.test-fixture.ts) at a frozen moment; every
// response, database call and log line is hashed into one digest pinned on
// the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import {
  oauthStateKey,
  signOAuthState,
} from "../_shared/google-oauth/oauth-state.ts";
import {
  type States,
  USER_ID,
  world,
} from "./calendar-auth-scenarios.test-fixture.ts";

const RUNS = Number(Deno.env.get("GCAL_AUTH_RUNS") ?? 1500);
const FROM = Number(Deno.env.get("GCAL_AUTH_FROM") ?? 0);
const DIGEST =
  "bec6a66ae2cd5324fdc68799bf73a0cef79d38c24af385450195832f5c5f5517";
const NOW = Date.parse("2026-12-12T10:00:00Z");
const ENV: Record<string, string> = {
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  GOOGLE_CLIENT_SECRET: "client-secret",
  GOOGLE_CLIENT_ID: "client-id",
};

type Handler = (req: Request) => Promise<Response>;

/** Imports index.ts with Deno.serve captured. */
async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  try {
    await import("./index.ts");
  } finally {
    deno.serve = realServe;
  }
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return handler;
}

/** Hex sha-256 of the text. */
async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Calendar states signed with the handler's key: this user, another user, expired. */
async function signedStates(): Promise<States> {
  const key = oauthStateKey(ENV.GOOGLE_CLIENT_SECRET);
  function state(userId: string, now = NOW): Promise<string> {
    return signOAuthState(
      { userId, tenantId: null, origin: null, addNew: false },
      key,
      now,
    );
  }
  return [
    await state(USER_ID),
    await state("33333333-3333-4333-8333-333333333333"),
    await state(USER_ID, NOW - 86_400_000),
  ];
}

/** One seeded request through the handler, as a JSON trace. */
async function run(
  handler: Handler,
  seed: number,
  states: States,
): Promise<string> {
  const w = world(seed, states);
  const logs: Array<string> = [];
  const savedError = console.error;
  console.error = (...args: Array<unknown>) =>
    logs.push(
      args
        .map((a) => (a instanceof Error ? a.message : JSON.stringify(a)))
        .join(" "),
    );
  if (!w.clientId) {
    Deno.env.delete("GOOGLE_CLIENT_ID");
  }
  const network = recordNetwork(w.routes);
  try {
    const response = await handler(w.request);
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    Deno.env.set("GOOGLE_CLIENT_ID", ENV.GOOGLE_CLIENT_ID);
    console.error = savedError;
  }
}

Deno.test({
  name: "google-calendar-auth keeps its behaviour",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const saved = Object.keys(ENV).map((k) => [k, Deno.env.get(k)] as const);
    const realNow = Date.now;
    Date.now = () => NOW;
    for (const [k, v] of Object.entries(ENV)) {
      Deno.env.set(k, v);
    }
    try {
      const handler = await servedHandler();
      const states = await signedStates();
      const traces: Array<string> = [];
      for (let i = FROM; i < FROM + RUNS; i++) {
        const trace = await run(handler, i, states);
        if (Deno.env.get("CHAR_DUMP")) {
          console.log(i, trace);
        }
        traces.push(await sha(trace));
      }
      const digest = await sha(traces.join("\n"));
      if (FROM === 0 && Deno.env.get("GCAL_AUTH_RUNS") === undefined) {
        assertEquals(digest, DIGEST);
      } else {
        console.log("digest", digest);
      }
    } finally {
      Date.now = realNow;
      for (const [k, v] of saved) {
        if (v === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, v);
        }
      }
    }
  },
});
