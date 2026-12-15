// Harness for the meta-whatsapp-webhook characterization tests: signs one
// Cloud API delivery as Meta and runs it through the deployed handler on a
// recorded network.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import { hmacSha256Hex } from "../_shared/security.ts";
import {
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const GRANTEE = "22222222-2222-4222-8222-222222222222";
export const OWNER = "44444444-4444-4444-8444-444444444444";
export const CLIENT = "55555555-5555-4555-8555-555555555555";
export const LINE_ID = "88888888-8888-4888-8888-888888888888";
export const PHONE_ID = "1055500001";
export const CONTACT = "972521234567";

const APP_SECRET = "meta-app-secret";

export const LINE = {
  id: LINE_ID,
  tenant_id: TENANT,
  user_id: OWNER,
  integration_type: "meta_whatsapp",
  is_active: true,
  settings: {
    phone_number_id: PHONE_ID,
    display_phone_number: "972500000002",
    carmen_role: "none",
  },
};

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("META_APP_SECRET", APP_SECRET);
Deno.env.set("META_WHATSAPP_WEBHOOK_VERIFY_TOKEN", "verify-token");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** Posts `payload` signed by Meta and records what the handler did. */
export async function deliver(
  payload: unknown,
  routes: Array<Route> = [],
  signature?: string,
): Promise<Run> {
  const body = JSON.stringify(payload);
  const signed = signature ?? `sha256=${await hmacSha256Hex(APP_SECRET, body)}`;
  return await run(
    new Request("http://fn.test/meta-whatsapp-webhook", {
      method: "POST",
      headers: { "x-hub-signature-256": signed },
      body,
    }),
    routes,
  );
}

/** Runs one request through the handler on the recorded network. */
export async function run(
  request: Request,
  routes: Array<Route> = [],
): Promise<Run> {
  const network = recordNetwork([...routes, ...baseRoutes()]);
  try {
    const res = await handler(request);
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // A verification challenge or a refusal answers plain text.
    }
    return { status: res.status, body, calls: network.calls };
  } finally {
    network.restore();
  }
}

/** One webhook delivery with a single change for the line's number. */
export function change(field: string, value: Record<string, unknown>) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "waba-1",
        changes: [
          {
            field,
            value: {
              metadata: {
                phone_number_id: PHONE_ID,
                display_phone_number: "972500000002",
              },
              ...value,
            },
          },
        ],
      },
    ],
  };
}

/** An inbound text from the contact. */
export function inboundText(text: string, id = "wamid.IN1") {
  return change("messages", {
    contacts: [{ wa_id: CONTACT, profile: { name: "Dana" } }],
    messages: [
      {
        id,
        from: CONTACT,
        timestamp: "1765440000",
        type: "text",
        text: { body: text },
      },
    ],
  });
}

/** Routes every scenario shares: the line, known to Meta (not Kapso). */
function baseRoutes(): Array<Route> {
  return [
    rest("GET", "tenant_integrations", [LINE], (c) =>
      c.url.includes("phone_number_id"),
    ),
  ];
}
