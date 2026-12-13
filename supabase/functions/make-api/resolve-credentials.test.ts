import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { resolveMakeCredentials } from "./resolve-credentials.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const ADMIN = "44444444-4444-4444-8444-444444444444";
const STRANGER = "55555555-5555-4555-8555-555555555555";

/** MEMBER belongs to TENANT, ADMIN is a super admin; TENANT and OTHER each have a make_api row. */
function db(failing: Record<string, string> = {}) {
  return fakeSupabase(
    {
      tenant_users: [{ tenant_id: TENANT, user_id: MEMBER }],
      tenant_integrations: [
        {
          tenant_id: TENANT,
          integration_type: "make_api",
          settings: { api_token: "tok-a", team_id: 7, region: "eu2" },
        },
        {
          tenant_id: OTHER,
          integration_type: "make_api",
          created_at: "2026-02-01T00:00:00Z",
          settings: { api_token: "tok-newer", team_id: "8" },
        },
        {
          tenant_id: OTHER,
          integration_type: "make_api",
          created_at: "2026-01-01T00:00:00Z",
          settings: { api_token: "tok-b", team_id: "9" },
        },
        {
          tenant_id: TENANT,
          integration_type: "google_ads",
          settings: { api_token: "not-make" },
        },
      ],
    },
    {
      failing,
      rpc: { is_super_admin: ({ _user_id }) => _user_id === ADMIN },
    },
  );
}

Deno.test("a sent token keeps working as before", async (t) => {
  await t.step(
    "token and team are used as sent, region defaults to eu1",
    async () => {
      const sb = db();
      assertEquals(
        await resolveMakeCredentials(sb, STRANGER, {
          api_token: "sent",
          team_id: "1",
          tenant_id: OTHER,
        }),
        {
          ok: true,
          credentials: { apiToken: "sent", teamId: "1", region: "eu1" },
        },
      );
      assertEquals(sb.queries.length, 0);
    },
  );

  await t.step(
    "a token without a team, or nothing at all, is a 400",
    async () => {
      const missing = {
        ok: false,
        status: 400,
        error: "API token and Team ID are required",
      };
      assertEquals(
        await resolveMakeCredentials(db(), MEMBER, { api_token: "x" }),
        missing,
      );
      assertEquals(
        await resolveMakeCredentials(db(), MEMBER, { team_id: "1" }),
        missing,
      );
      assertEquals(
        await resolveMakeCredentials(db(), MEMBER, {
          api_token: "x",
          tenant_id: TENANT,
        }),
        missing,
      );
    },
  );
});

Deno.test("tenant_id alone reads that tenant's saved account", async (t) => {
  await t.step("a member gets its tenant's account", async () => {
    assertEquals(
      await resolveMakeCredentials(db(), MEMBER, { tenant_id: TENANT }),
      {
        ok: true,
        credentials: { apiToken: "tok-a", teamId: "7", region: "eu2" },
      },
    );
  });

  await t.step("a sent region wins over the saved one", async () => {
    const res = await resolveMakeCredentials(db(), MEMBER, {
      tenant_id: TENANT,
      region: "us1",
    });
    assertEquals(res.ok && res.credentials.region, "us1");
  });

  await t.step("a non-member of the tenant gets 403 and no token", async () => {
    const sb = db();
    assertEquals(
      await resolveMakeCredentials(sb, MEMBER, { tenant_id: OTHER }),
      {
        ok: false,
        status: 403,
        error: "Forbidden",
      },
    );
    assertEquals(
      sb.queries.some((q) => q.table === "tenant_integrations"),
      false,
    );
  });

  await t.step(
    "a super admin gets any tenant's account, the oldest row when there are two",
    async () => {
      assertEquals(
        await resolveMakeCredentials(db(), ADMIN, { tenant_id: OTHER }),
        {
          ok: true,
          credentials: { apiToken: "tok-b", teamId: "9", region: "eu1" },
        },
      );
    },
  );

  await t.step(
    "the lookup is scoped to the tenant and to make_api",
    async () => {
      const sb = db();
      await resolveMakeCredentials(sb, MEMBER, { tenant_id: TENANT });
      const q = sb.queries.find((x) => x.table === "tenant_integrations");
      assertEquals(q?.filters, [
        ["eq", "tenant_id", TENANT],
        ["eq", "integration_type", "make_api"],
      ]);
    },
  );

  await t.step("a tenant without a saved account gets 400", async () => {
    const sb = fakeSupabase(
      { tenant_users: [{ tenant_id: TENANT, user_id: MEMBER }] },
      { rpc: { is_super_admin: () => false } },
    );
    assertEquals(
      await resolveMakeCredentials(sb, MEMBER, { tenant_id: TENANT }),
      {
        ok: false,
        status: 400,
        error: "Make is not connected for this organization",
      },
    );
  });

  await t.step("a failed lookup throws", async () => {
    await assertRejects(
      () =>
        resolveMakeCredentials(db({ tenant_integrations: "boom" }), MEMBER, {
          tenant_id: TENANT,
        }),
      Error,
      "make_api lookup failed: boom",
    );
  });
});
