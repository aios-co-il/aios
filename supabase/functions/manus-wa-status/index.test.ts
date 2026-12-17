import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { encodeBase64Url } from "jsr:@std/encoding@1/base64url";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LINE_A = "ca11ca11-ca11-4a11-8a11-ca11ca11ca11";
const LINE_B = "cb11cb11-cb11-4b11-8b11-cb11cb11cb11";
const OWNER_A_ID = "0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a";
const CAMPAIGNER_A_ID = "2a2a2a2a-2a2a-4a2a-8a2a-2a2a2a2a2a2a";
const OWNER_B_ID = "0b0b0b0b-0b0b-4b0b-8b0b-0b0b0b0b0b0b";
const SUPER_ID = "5e5e5e5e-5e5e-4e5e-8e5e-5e5e5e5e5e5e";

/** An unsigned user JWT (verify_jwt is not under test); getClaims needs exp and base64url parts. */
function userJwt(sub: string): string {
  function enc(o: unknown): string {
    return encodeBase64Url(new TextEncoder().encode(JSON.stringify(o)));
  }
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ role: "authenticated", sub, exp })}.${enc("signature")}`;
}

const OWNER_A = userJwt(OWNER_A_ID);
const CAMPAIGNER_A = userJwt(CAMPAIGNER_A_ID);
const OWNER_B = userJwt(OWNER_B_ID);
const SUPER = userJwt(SUPER_ID);

/** Each tenant's Manus line, as the gateway knows it. */
const LINES = [
  {
    id: LINE_A,
    tenant_id: TENANT_A,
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
    api_key: "key-b",
    settings: { instance_id: "inst-b" },
  },
];

/** A gateway status call: the path and the key it was signed with. */
type GatewayCall = { path: string; apiKey: string | null };

/** Runs one request per caller through the handler; returns replies, gateway calls and settings writes. */
async function run(
  calls: Array<{ token: string; body: Record<string, unknown> }>,
) {
  const http = fakeSupabaseHttp({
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

Deno.test({
  name: "manus-wa-status records a line's status only for its own tenant",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "another org's member, with its own apiKey or without, cannot write status and phone into this org's line",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          {
            token: OWNER_B,
            body: {
              integrationId: LINE_A,
              instanceId: "attacker-inst",
              apiKey: "attacker-key",
            },
          },
          { token: OWNER_B, body: { integrationId: LINE_A } },
        ]);

        assertEquals(
          replies.map((r) => r.status),
          [403, 403],
        );
        assertEquals(replies[0].body, { error: "Forbidden" });
        assertEquals(gateway, []);
        assertEquals(settingsWrites, []);
      },
    );

    await t.step(
      "an unknown or malformed line id gets the same 403 as another org's line",
      async () => {
        const { replies, settingsWrites } = await run([
          {
            token: OWNER_A,
            body: { integrationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" },
          },
          { token: OWNER_A, body: { integrationId: "not-a-uuid" } },
        ]);

        assertEquals(replies, [
          { status: 403, body: { error: "Forbidden" } },
          { status: 403, body: { error: "Forbidden" } },
        ]);
        assertEquals(settingsWrites, []);
      },
    );

    await t.step(
      "an owner and a campaigner of the line's tenant record its status, read with the line's own key",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          { token: OWNER_A, body: { integrationId: LINE_A } },
          {
            token: CAMPAIGNER_A,
            body: {
              integrationId: LINE_A,
              instanceId: "other-inst",
              apiKey: "other-key",
            },
          },
        ]);

        assertEquals(
          replies.map((r) => r.status),
          [200, 200],
        );
        assertEquals(gateway, [
          { path: "/api/v1/instances/inst-a/status", apiKey: "key-a" },
          { path: "/api/v1/instances/inst-a/status", apiKey: "key-a" },
        ]);
        assertStrictEquals(settingsWrites.length, 2);
        assertEquals(settingsWrites[0], {
          id: `eq.${LINE_A}`,
          tenant: `eq.${TENANT_A}`,
          settings: {
            instance_id: "inst-a",
            status: "connected",
            phone_number: "972500000666",
          },
        });
      },
    );

    await t.step("a super admin records any org's line", async () => {
      const { replies, settingsWrites } = await run([
        { token: SUPER, body: { integrationId: LINE_B } },
      ]);

      assertStrictEquals(replies[0].status, 200);
      assertEquals(
        settingsWrites.map((w) => [w.id, w.tenant]),
        [[`eq.${LINE_B}`, `eq.${TENANT_B}`]],
      );
    });

    await t.step(
      "a status probe with the caller's own instance and key, and no line, writes nothing",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          {
            token: OWNER_B,
            body: { instanceId: "own-inst", apiKey: "own-key" },
          },
        ]);

        assertStrictEquals(replies[0].status, 200);
        assertEquals(gateway, [
          { path: "/api/v1/instances/own-inst/status", apiKey: "own-key" },
        ]);
        assertEquals(settingsWrites, []);
      },
    );
  },
});
