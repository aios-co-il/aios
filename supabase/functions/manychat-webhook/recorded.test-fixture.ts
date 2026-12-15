// Harness for the manychat-webhook characterization tests: one webhook
// request through the deployed handler on a recorded network.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import {
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const CLIENT = "55555555-5555-4555-8555-555555555555";
export const LEAD = "66666666-6666-4666-8666-666666666666";
export const LINE = "88888888-8888-4888-8888-888888888888";
export const SECRET = "manychat-secret";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** The active ManyChat line of TENANT the default URL names. */
export const LINE_ROW: Route = rest("GET", "tenant_integrations", [
  { tenant_id: TENANT },
]);

/** The HMAC-SHA256 hex of `body` under `secret`, as ManyChat signs it. */
export async function signature(body: string, secret = SECRET) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type WebhookInit = {
  /** A string is sent as is; anything else as JSON. */
  body?: unknown;
  method?: string;
  /** The x-manychat-signature header; "sign" signs the body with SECRET. */
  signature?: string | null;
  /** MANYCHAT_WEBHOOK_SECRET for this request; null leaves it unset. */
  secret?: string | null;
  /** The query string of the webhook URL; by default it names LINE. */
  query?: string;
};

/** A ManyChat message event from subscriber `sub-1`. */
export function event(overrides: Record<string, unknown> = {}) {
  return {
    subscriber: { id: "sub-1", whatsapp_phone: "+972 50-123-4567" },
    message: { text: "שלום" },
    ...overrides,
  };
}

/** Sends one webhook request on the recorded network. */
export async function send(
  routes: Array<Route>,
  init: WebhookInit = {},
): Promise<Run> {
  const network = recordNetwork([...routes, LINE_ROW]);
  const method = init.method ?? "POST";
  const text =
    init.body === undefined
      ? JSON.stringify(event())
      : typeof init.body === "string"
        ? init.body
        : JSON.stringify(init.body);
  const secret = init.secret === undefined ? SECRET : init.secret;
  if (secret === null) {
    Deno.env.delete("MANYCHAT_WEBHOOK_SECRET");
  } else {
    Deno.env.set("MANYCHAT_WEBHOOK_SECRET", secret);
  }
  const headers = new Headers({ "Content-Type": "application/json" });
  const sig = init.signature === undefined ? "sign" : init.signature;
  if (sig !== null) {
    headers.set(
      "x-manychat-signature",
      sig === "sign" ? await signature(text) : sig,
    );
  }
  try {
    const res = await handler(
      new Request(
        `http://fn.test/manychat-webhook${init.query ?? `?integration=${LINE}`}`,
        {
          method,
          headers,
          body: method === "OPTIONS" ? undefined : text,
        },
      ),
    );
    const body = await res.text();
    let parsed: unknown = body;
    try {
      parsed = JSON.parse(body);
    } catch {
      // The preflight has no body.
    }
    return { status: res.status, body: parsed, calls: network.calls };
  } finally {
    network.restore();
    Deno.env.delete("MANYCHAT_WEBHOOK_SECRET");
  }
}
