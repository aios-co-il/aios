// Harness for the send-green-api-file characterization tests: one multipart
// request through the deployed handler on a recorded network.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import { withUserColumnGrants } from "../_shared/testing/user-column-grants.ts";
import {
  external,
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const USER = "33333333-3333-4333-8333-333333333333";
export const CLIENT = "55555555-5555-4555-8555-555555555555";
export const LEAD = "66666666-6666-4666-8666-666666666666";
export const GROUP = "77777777-7777-4777-8777-777777777777";
export const LINE = "88888888-8888-4888-8888-888888888888";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

export const handler = await loadServedHandler(
  new URL("./index.ts", import.meta.url),
);

/** The signed-in user. */
export const SIGNED_IN: Route = external("/auth/v1/user", {
  id: USER,
  aud: "authenticated",
});

/** The user is a member of the tenant. */
export const MEMBER: Route = rest("GET", "tenant_users", [{ user_id: USER }]);

/** Whether the user is a super admin. */
export function superAdmin(value: boolean): Route {
  return rest("POST", "rpc/is_super_admin", value);
}

/** The resolver's row for a recipient. */
export function recipient(kind: string, clients: Array<string>): Route {
  return rest("POST", "rpc/resolve_send_recipient", [
    {
      recipient_kind: kind,
      client_ids: clients,
      lead_id: null,
      group_id: null,
      ambiguous: false,
      sender_staff: false,
    },
  ]);
}

/** The user's own Green line (or the named one), overridable. */
export function greenLine(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [
    {
      id: LINE,
      tenant_id: TENANT,
      user_id: USER,
      api_key: "green-token",
      settings: { instance_id: "1101" },
      ...overrides,
    },
  ]);
}

/** Green API accepts the file. */
export const GREEN_OK: Route = external("api.green-api.com", {
  idMessage: "BAE5-1",
});

/** Every route a user's file send to a staff phone needs, after `extra`. */
export function userSend(...extra: Array<Route>): Array<Route> {
  return [
    ...extra,
    SIGNED_IN,
    MEMBER,
    superAdmin(false),
    recipient("staff", []),
    greenLine(),
    GREEN_OK,
  ];
}

export type FileSpec = { bytes?: string; name?: string; type?: string } | null;

/** Sends one multipart request on the recorded network. */
export async function send(
  routes: Array<Route>,
  init: {
    fields?: Record<string, string>;
    file?: FileSpec;
    method?: string;
    auth?: string | null;
  } = {},
): Promise<Run> {
  const network = recordNetwork(routes);
  globalThis.fetch = withUserColumnGrants(globalThis.fetch);
  const headers = new Headers();
  const auth = init.auth === undefined ? "Bearer user-jwt" : init.auth;
  if (auth !== null) {
    headers.set("Authorization", auth);
  }
  const method = init.method ?? "POST";
  const form = new FormData();
  const fields = init.fields ?? {
    tenantId: TENANT,
    phoneNumber: "050-1234567",
  };
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, value);
  }
  const file =
    init.file === undefined
      ? { bytes: "PNGDATA", name: "pic.png", type: "image/png" }
      : init.file;
  if (file) {
    form.append(
      "file",
      new File([file.bytes ?? ""], file.name ?? "", { type: file.type ?? "" }),
    );
  }
  try {
    const res = await handler(
      new Request("http://fn.test/send-green-api-file", {
        method,
        headers,
        body: method === "OPTIONS" ? undefined : form,
      }),
    );
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // The preflight has no body.
    }
    return {
      status: res.status,
      body: parsed,
      calls: network.calls.map(stableCall),
    };
  } finally {
    network.restore();
  }
}

/** A multipart body with its random boundary masked. */
export function stableCall(call: Call): Call {
  if (typeof call.body !== "string") {
    return call;
  }
  const boundary = call.body.match(/^--(\S+)/)?.[1];
  return boundary
    ? { ...call, body: call.body.replaceAll(boundary, "<boundary>") }
    : call;
}
