/** Shared harness for the manus-wa-status handler tests: two tenants, their lines and users. */

import { encodeBase64Url } from "jsr:@std/encoding@1/base64url";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
export const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const LINE_A = "ca11ca11-ca11-4a11-8a11-ca11ca11ca11";
export const LINE_B = "cb11cb11-cb11-4b11-8b11-cb11cb11cb11";
export const BARE_A = "ca22ca22-ca22-4a22-8a22-ca22ca22ca22";
export const GREEN_A = "ca33ca33-ca33-4a33-8a33-ca33ca33ca33";
export const OWNER_A_ID = "0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a";
export const CAMPAIGNER_A_ID = "2a2a2a2a-2a2a-4a2a-8a2a-2a2a2a2a2a2a";
export const OWNER_B_ID = "0b0b0b0b-0b0b-4b0b-8b0b-0b0b0b0b0b0b";
export const SUPER_ID = "5e5e5e5e-5e5e-4e5e-8e5e-5e5e5e5e5e5e";

/** An unsigned user JWT (verify_jwt is not under test); getClaims needs exp and base64url parts. */
export function userJwt(sub: string): string {
  function enc(o: unknown): string {
    return encodeBase64Url(new TextEncoder().encode(JSON.stringify(o)));
  }
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ role: "authenticated", sub, exp })}.${enc("signature")}`;
}

export const OWNER_A = userJwt(OWNER_A_ID);
export const CAMPAIGNER_A = userJwt(CAMPAIGNER_A_ID);
export const OWNER_B = userJwt(OWNER_B_ID);
export const SUPER = userJwt(SUPER_ID);

/** Each tenant's Manus line; A also has a Manus line without an instance yet and a Green API line. */
export const LINES = [
  {
    id: LINE_A,
    tenant_id: TENANT_A,
    integration_type: "manus_wa",
    api_key: "key-a",
    settings: {
      instance_id: "inst-a",
      status: "connected",
      phone_number: "972501111111",
    },
  },
  {
    id: LINE_B,
    tenant_id: TENANT_B,
    integration_type: "manus_wa",
    api_key: "key-b",
    settings: { instance_id: "inst-b" },
  },
  {
    id: BARE_A,
    tenant_id: TENANT_A,
    integration_type: "manus_wa",
    api_key: "key-bare",
    settings: {},
  },
  {
    id: GREEN_A,
    tenant_id: TENANT_A,
    integration_type: "green_api",
    api_key: "green-token",
    settings: { instance_id: "green-inst" },
  },
];

/** A gateway status call: the path and the key it was signed with. */
export type GatewayCall = { path: string; apiKey: string | null };

/** Runs one request per caller through the handler; returns replies, gateway calls and settings writes. */
export async function run(
  calls: Array<{ token: string; body: Record<string, unknown> }>,
  { failing = {}, failWrites = false } = {},
) {
  const http = fakeSupabaseHttp({
    failing,
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: LINES,
      tenant_users: [
        { tenant_id: TENANT_A, user_id: OWNER_A_ID, role: "owner" },
        { tenant_id: TENANT_A, user_id: CAMPAIGNER_A_ID, role: "campaigner" },
        { tenant_id: TENANT_B, user_id: OWNER_B_ID, role: "owner" },
      ],
    },
    users: {
      [OWNER_A]: OWNER_A_ID,
      [CAMPAIGNER_A]: CAMPAIGNER_A_ID,
      [OWNER_B]: OWNER_B_ID,
      [SUPER]: SUPER_ID,
    },
    rpc: { is_super_admin: ({ _user_id }) => _user_id === SUPER_ID },
    other: () =>
      Response.json({
        success: true,
        status: "connected",
        phoneNumber: "972500000666",
      }),
  });
  const gateway: Array<GatewayCall> = [];
  function fetch(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    if (!request.url.startsWith(SUPABASE_URL)) {
      gateway.push({
        path: new URL(request.url).pathname,
        apiKey: request.headers.get("X-Api-Key"),
      });
    }
    if (failWrites && request.method === "PATCH") {
      return Promise.resolve(
        Response.json({ message: "disk full", code: "XX000" }, { status: 400 }),
      );
    }
    return http.fetch(request);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  };
  const replies = await withRuntime({ env, fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const out = [];
    for (const { token, body } of calls) {
      const res = await handle(
        new Request(`${SUPABASE_URL}/functions/v1/manus-wa-status`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        }),
      );
      out.push({ status: res.status, body: await res.json() });
    }
    return out;
  });
  const settingsWrites = http.calls
    .filter((c) => c.method === "PATCH")
    .map((c) => ({
      id: c.url.searchParams.get("id"),
      tenant: c.url.searchParams.get("tenant_id"),
      settings: (c.body as { settings: Record<string, unknown> }).settings,
    }));
  return { replies, gateway, settingsWrites };
}
