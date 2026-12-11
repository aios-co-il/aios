// Harness for the green-api-webhook characterization tests: runs one webhook
// call through the deployed handler on a recorded network.
import {
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "./index.network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OWNER = "44444444-4444-4444-8444-444444444444";
export const CLIENT = "55555555-5555-4555-8555-555555555555";
export const LEAD = "77777777-7777-4777-8777-777777777777";
export const GROUP = "66666666-6666-4666-8666-666666666666";
export const INSTANCE = "1101000001";
export const SELF_WID = "972500000001@c.us";
export const CONTACT_WID = "972521234567@c.us";
export const GROUP_JID = "120363416882903532@g.us";

const LINE = {
  id: "88888888-8888-4888-8888-888888888888",
  tenant_id: TENANT,
  user_id: OWNER,
  settings: { carmen_role: "none", phone_number: "972500000001" },
  instance_id: INSTANCE,
  api_key: "line-api-token",
};

export const TEXT = {
  typeMessage: "textMessage",
  textMessageData: { textMessage: "שלום, אפשר פרטים?" },
};

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");

const handler = await captureHandler();

/** Sends one webhook call through the handler and records what it did. */
export async function run(
  payload: unknown,
  routes: Array<Route> = [],
  method = "POST",
): Promise<Run> {
  const network = recordNetwork([...routes, ...baseRoutes()]);
  try {
    const res = await handler(
      new Request("http://fn.test/green-api-webhook", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify(payload) : undefined,
      }),
    );
    // Let fire-and-forget calls (trigger-automation) start.
    await new Promise((resolve) => setTimeout(resolve, 0));

    return {
      status: res.status,
      body: await res.json().catch(() => null),
      calls: network.calls,
    };
  } finally {
    network.restore();
  }
}

/** A message webhook from the contact, a group, or our own number. */
export function message(
  typeWebhook: string,
  chatId: string,
  messageData: unknown,
  sender = CONTACT_WID,
) {
  return {
    typeWebhook,
    instanceData: { idInstance: INSTANCE, wid: SELF_WID },
    idMessage: "BAE5MSG0001",
    senderData: { chatId, sender, senderName: "Dana", chatName: "Dana" },
    messageData,
  };
}

/** A status webhook (outgoingMessageStatus, incomingMessageStatus). */
export function statusCall(
  typeWebhook: string,
  chatId: string,
  fields: Record<string, unknown>,
) {
  return {
    typeWebhook,
    instanceData: { idInstance: INSTANCE, wid: SELF_WID },
    chatId,
    ...fields,
  };
}

/** Answers a read by which columns it selects. */
export function bySelect(
  answers: Array<[string, unknown]>,
  fallback: unknown,
): (call: Call) => unknown {
  return (call) =>
    answers.find(([column]) => call.url.includes(column))?.[1] ?? fallback;
}

/** Routes every scenario shares: a healthy database and a known line. */
function baseRoutes(): Array<Route> {
  return [
    rest("GET", "tenants", [{ id: TENANT }]),
    rest("GET", "tenant_integrations", [LINE], (c) =>
      c.url.includes("instance_id=eq."),
    ),
    rest("GET", "profiles", [{ full_name: "Line Owner" }]),
  ];
}

/** Imports the function with Deno.serve stubbed, returning its handler. */
async function captureHandler(): Promise<(req: Request) => Promise<Response>> {
  const serve = Deno.serve;
  let captured: ((req: Request) => Promise<Response>) | null = null;
  Object.defineProperty(Deno, "serve", {
    value: (h: (req: Request) => Promise<Response>) => {
      captured = h;
    },
    configurable: true,
  });
  await import("./index.ts");
  Object.defineProperty(Deno, "serve", { value: serve, configurable: true });
  if (!captured) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return captured;
}
