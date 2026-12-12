import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { type CallerCheck, syncCallerDenied } from "./caller-access.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const ADMIN = "44444444-4444-4444-8444-444444444444";
const OUTSIDER = "55555555-5555-4555-8555-555555555555";
const OWN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SHARED = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const FOREIGN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const MISSING = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SERVICE_KEY = "sb_secret_test";
const tokens: Record<string, string> = {
  member: MEMBER,
  admin: ADMIN,
  outsider: OUTSIDER,
};

/** MEMBER belongs to TENANT; ADMIN is a super admin; SHARED (OTHER's) is shared with TENANT. */
function db(failing: Record<string, string> = {}) {
  return fakeSupabase(
    {
      tenant_users: [{ tenant_id: TENANT, user_id: MEMBER }],
      tenant_integrations: [
        { id: OWN, tenant_id: TENANT },
        { id: SHARED, tenant_id: OTHER },
        { id: FOREIGN, tenant_id: OTHER },
      ],
    },
    {
      failing,
      rpc: {
        is_super_admin: ({ _user_id }) => _user_id === ADMIN,
        tenant_can_use_integration: ({ p_tenant_id, p_integration_id }) =>
          p_tenant_id === TENANT && p_integration_id === SHARED,
      },
    },
  );
}

/** The status the check answers (200 when the caller may go on). */
async function statusFor(
  token: string,
  integrationId?: string,
  failing?: Record<string, string>,
): Promise<number> {
  const check: CallerCheck = {
    authorization: `Bearer ${token}`,
    serviceRoleKeys: [SERVICE_KEY],
    userIdOf: (t) => Promise.resolve(tokens[t] ?? null),
    db: db(failing) as unknown as CallerCheck["db"],
    tenantId: TENANT,
    integrationId,
  };
  return (await syncCallerDenied(check))?.status ?? 200;
}

Deno.test("service role may sync any tenant and integration", async () => {
  assertEquals(await statusFor(SERVICE_KEY, FOREIGN), 200);
  assertEquals(await statusFor(fakeJwt({ role: "service_role" })), 200);
});

Deno.test("anon key and unknown tokens get 401", async () => {
  assertEquals(await statusFor(ANON_KEY), 401);
  assertEquals(await statusFor("nobody", OWN), 401);
});

Deno.test("a member syncs own and shared integrations only", async () => {
  assertEquals(await statusFor("member"), 200);
  assertEquals(await statusFor("member", OWN), 200);
  assertEquals(await statusFor("member", SHARED), 200);
  assertEquals(await statusFor("member", MISSING), 200);
  assertEquals(await statusFor("member", FOREIGN), 403);
});

Deno.test("a non-member gets 403; a super admin may sync", async () => {
  assertEquals(await statusFor("outsider"), 403);
  assertEquals(await statusFor("outsider", OWN), 403);
  assertEquals(await statusFor("admin", FOREIGN), 200);
});

Deno.test("a failed lookup throws instead of allowing", async () => {
  await assertRejects(
    () => statusFor("member", FOREIGN, { tenant_integrations: "down" }),
    Error,
    "tenant_integrations lookup failed",
  );
  await assertRejects(
    () => statusFor("member", undefined, { tenant_users: "down" }),
    Error,
    "tenant_users lookup failed",
  );
});
