// Harness for the manus-wa-webhook characterization tests: runs one webhook
// call through the deployed handler on a recorded network, and reduces what
// it did to a snapshot entry.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import {
  Status,
  external,
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const OWNER = "44444444-4444-4444-8444-444444444444";
export const LINE_ID = "88888888-8888-4888-8888-888888888888";
export const INSTANCE = "inst-1";
export const SECRET = "line-secret";
export const MY_PHONE = "972500000001";

/** The line every scenario's instance id finds. */
export const LINE = {
  id: LINE_ID,
  tenant_id: TENANT,
  user_id: OWNER,
  api_key: "line-api-key",
  settings: {
    instance_id: INSTANCE,
    webhook_secret: SECRET,
    phone_number: MY_PHONE,
    carmen_role: "carmen",
  },
};

export type Sent = {
  payload: unknown;
  routes?: Array<Route>;
  headers?: Record<string, string>;
  method?: string;
  query?: string;
};

export type Entry = {
  status: number;
  body: unknown;
  requests: Array<string>;
  digest: string;
};

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");

// The handler waits 2.6 s for a paired Green API event and retries a voice
// transcript every second; the test does not wait.
const realSetTimeout = globalThis.setTimeout;
Object.assign(globalThis, { setTimeout: shortTimeout });

// Group-turn claims bucket by the minute; pin the clock so the claim key holds.
Date.now = () => 1_797_000_000_000;

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** A timer that skips the handler's long waits. */
function shortTimeout(
  fn: () => void,
  ms?: number,
): ReturnType<typeof realSetTimeout> {
  return realSetTimeout(fn, ms === 2600 || ms === 1000 ? 0 : ms);
}

/** Sends one webhook call and records the response and every request. */
export async function run(sent: Sent): Promise<Entry> {
  const network = recordNetwork([...(sent.routes ?? []), ...baseRoutes()]);
  try {
    const method = sent.method ?? "POST";
    const res = await handler(
      new Request(`http://fn.test/manus-wa-webhook${sent.query ?? ""}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-wa-gateway-secret": SECRET,
          ...sent.headers,
        },
        body: method === "POST" ? JSON.stringify(sent.payload) : undefined,
      }),
    );
    const body = await res.json().catch(() => null);
    // Let fire-and-forget writes and sends reach the network.
    for (let i = 0; i < 20; i++) {
      await new Promise((resolve) => realSetTimeout(resolve, 0));
    }
    return await entryOf(
      res.status,
      body,
      network.calls.filter((c) => !AI_KEY_CALLS.some((p) => c.url.includes(p))),
    );
  } finally {
    network.restore();
  }
}

// _shared/ai.ts caches its OpenAI key for the whole test process, so whether
// it looks the key up or calls OpenAI depends on the tests that ran first.
// OpenAI always fails here, and those calls stay out of the log.
const AI_KEY_CALLS = [
  "integration_type=eq.llm",
  "api.openai.com",
  "/rest/v1/ai_usage_log",
];

/** A readable request list, plus a digest of every request's body. */
async function entryOf(
  status: number,
  body: unknown,
  calls: Array<Call>,
): Promise<Entry> {
  const bytes = new TextEncoder().encode(JSON.stringify(calls));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return {
    status,
    body,
    requests: calls.map((c) => `${c.method} ${c.url.replace("http://", "")}`),
    digest: [...new Uint8Array(hash)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 32),
  };
}

/** Routes every scenario shares: the line, found by its instance id. */
function baseRoutes(): Array<Route> {
  return [
    external("api.openai.com", new Status(500)),
    rest("GET", "tenant_integrations", [LINE], (c) =>
      c.url.includes(`settings->>instance_id=eq.${INSTANCE}`),
    ),
  ];
}

/** Answers a read by a fragment of its URL. */
export function byUrl(
  answers: Array<[string, unknown]>,
  fallback: unknown = [],
): (call: Call) => unknown {
  return (call) =>
    answers.find(([part]) => call.url.includes(part))?.[1] ?? fallback;
}

/** A Manus message event. */
export function msg(fields: Record<string, unknown>) {
  return {
    event: "message",
    instanceId: INSTANCE,
    id: "MSG-1",
    ...fields,
  };
}

/** A Claude project route of the tenant, for phones it allows. */
export function projectRoute(allowedPhones: Array<string>): Route {
  return rest("GET", "carmen_project_routes", [
    {
      id: "route-1",
      tenant_id: TENANT,
      owner_user_id: OWNER,
      trigger_word: "קלוד",
      aliases: [],
      label: "CTO",
      description: null,
      cloud_session_id: "session_1",
      allowed_phones: allowedPhones,
      emoji: "🛠",
      is_default: false,
    },
  ]);
}
