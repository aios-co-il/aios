/** Shared harness for the manage-manus-wa handler tests: tenants, users, lines and a Staging run. */

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { jwt, SERVICE_KEY } from "./test-fixtures.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
export const GATEWAY = "https://gateway.test";
export const TENANT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const MEMBER_ID = "33333333-3333-4333-8333-333333333333";
export const OUTSIDER_ID = "66666666-6666-4666-8666-666666666666";
export const MEMBER = jwt({ role: "authenticated", sub: MEMBER_ID });
export const OUTSIDER = jwt({ role: "authenticated", sub: OUTSIDER_ID });
export const ALLOWED_PHONE = "972501234567";

/** Another org, with its own Manus line. */
export const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const OWNER_ID = "0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a";
export const MANAGER_ID = "1a1a1a1a-1a1a-4a1a-8a1a-1a1a1a1a1a1a";
export const CAMPAIGNER_ID = "2a2a2a2a-2a2a-4a2a-8a2a-2a2a2a2a2a2a";
export const OWNER_B_ID = "0b0b0b0b-0b0b-4b0b-8b0b-0b0b0b0b0b0b";
export const SUPER_ID = "5e5e5e5e-5e5e-4e5e-8e5e-5e5e5e5e5e5e";
/** Owner of TENANT through tenant_users.role. */
export const OWNER = jwt({ role: "authenticated", sub: OWNER_ID });
/** Team manager of TENANT through user_roles. */
export const MANAGER = jwt({ role: "authenticated", sub: MANAGER_ID });
/** A campaigner of TENANT: a member without an admin role. */
export const CAMPAIGNER = jwt({ role: "authenticated", sub: CAMPAIGNER_ID });
export const OWNER_B = jwt({ role: "authenticated", sub: OWNER_B_ID });
export const SUPER = jwt({ role: "authenticated", sub: SUPER_ID });
export const FOREIGN_SERVICE = jwt({
  role: "service_role",
  ref: "other-project",
});

/** TENANT_B's Manus line. */
export const LINE_B = {
  id: "manus-b",
  tenant_id: TENANT_B,
  integration_type: "manus_wa",
  is_active: true,
  api_key: "key-b",
  settings: { instance_id: "inst-b" },
};

/** Carmen's Manus line of TENANT. */
export const LINE = {
  id: "manus-1",
  tenant_id: TENANT,
  integration_type: "manus_wa",
  is_active: true,
  api_key: "key-1",
  settings: { instance_id: "inst-1" },
};

/** A line of TENANT moved off Manus to the AIOS gateway. */
export const OWN_GATEWAY = "https://own-gateway.test";
export const GATEWAY_LINE = {
  id: "gateway-1",
  tenant_id: TENANT,
  integration_type: "manus_wa",
  is_active: true,
  api_key: "key-2",
  settings: { instance_id: "inst-2", gateway_url: OWN_GATEWAY },
};

/** TENANT's Green API line: not a Manus line, so manage-manus-wa never finds it. */
export const GREEN_LINE = {
  id: "green-1",
  tenant_id: TENANT,
  integration_type: "green_api",
  is_active: true,
  api_key: "green-token",
  settings: { instance_id: "green-inst" },
};

export type Call = { token: string; body: Record<string, unknown> };

/** Runs these requests through the deployed handler on Staging; returns each status and body, and the gateway posts. */
export async function run(
  calls: Array<Call>,
  failing: Record<string, string> = {},
  extraEnv: Record<string, string> = {},
  rpc: Record<string, (args: Record<string, unknown>) => unknown> = {},
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: [LINE, GATEWAY_LINE, LINE_B, GREEN_LINE],
      tenant_users: [
        { tenant_id: TENANT, user_id: MEMBER_ID },
        { tenant_id: TENANT, user_id: OWNER_ID, role: "owner" },
        { tenant_id: TENANT, user_id: MANAGER_ID, role: "member" },
        { tenant_id: TENANT, user_id: CAMPAIGNER_ID, role: "campaigner" },
        { tenant_id: TENANT_B, user_id: OWNER_B_ID, role: "owner" },
      ],
      user_roles: [
        { user_id: MANAGER_ID, tenant_id: TENANT, role: "team_manager" },
        { user_id: CAMPAIGNER_ID, tenant_id: TENANT, role: "campaigner" },
        { user_id: SUPER_ID, tenant_id: null, role: "super_admin" },
      ],
    },
    users: {
      [MEMBER]: MEMBER_ID,
      [OUTSIDER]: OUTSIDER_ID,
      [OWNER]: OWNER_ID,
      [MANAGER]: MANAGER_ID,
      [CAMPAIGNER]: CAMPAIGNER_ID,
      [OWNER_B]: OWNER_B_ID,
      [SUPER]: SUPER_ID,
    },
    rpc: { is_super_admin: ({ _user_id }) => _user_id === SUPER_ID, ...rpc },
    failing,
    other: () => Response.json({ success: true }),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    MANUS_GATEWAY_URL: GATEWAY,
    APP_ENV: "staging",
    STAGING_SAFE_MODE: "true",
    STAGING_ALLOWED_PHONE_NUMBERS: ALLOWED_PHONE,
    WA_GATEWAY_ALLOWED_HOSTS: new URL(OWN_GATEWAY).hostname,
    ...extraEnv,
  };
  const replies = await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const out = [];
    for (const { token, body } of calls) {
      const res = await handle(
        new Request(`${SUPABASE_URL}/functions/v1/manage-manus-wa`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        }),
      );
      out.push({ status: res.status, body: await res.json() });
    }
    return out;
  });
  const gateway = http.calls.filter((c) => c.url.origin === GATEWAY);
  return { replies, gateway, http };
}
