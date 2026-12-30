import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://avatar-test.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const CHANNEL = "33333333-3333-4333-8333-333333333333";
const users = {
  admin: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  member: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  outsider: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
};

/** The answer to this bearer, whether an image was made, and the channel updates sent. */
async function call(bearer: string, body: Record<string, unknown> = {}) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users,
    tables: {
      tenant_users: [
        { tenant_id: TENANT, user_id: users.admin },
        { tenant_id: TENANT, user_id: users.member },
        { tenant_id: OTHER_TENANT, user_id: users.outsider },
      ],
      team_channels: [{ id: CHANNEL, tenant_id: TENANT }],
    },
    rpc: {
      is_super_admin: () => false,
      is_channel_admin: ({ p_channel_id, p_user_id }) =>
        p_channel_id === CHANNEL && p_user_id === users.admin,
    },
    other: () => Response.json({ data: [{ b64_json: btoa("png") }] }),
  });
  // The fake has no storage endpoint; an upload just succeeds.
  async function serve(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    return new Request(input, init).url.startsWith(`${SUPABASE_URL}/storage/`)
      ? Response.json({ Id: "1", Key: "k" })
      : await http.fetch(input, init);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    OPENAI_API_KEY: "openai",
  };
  return await withRuntime({ env, fetch: serve }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const res = await handle(
      new Request(SUPABASE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}` },
        body: JSON.stringify({
          prompt: "a fox",
          channelId: CHANNEL,
          tenantId: TENANT,
          ...body,
        }),
      }),
    );
    await res.body?.cancel();
    return {
      status: res.status,
      madeImage: http.calls.some((c) => c.url.hostname === "api.openai.com"),
      updates: http.calls
        .filter((c) => c.method === "PATCH")
        .map((c) => [
          c.url.searchParams.get("id"),
          c.url.searchParams.get("tenant_id"),
        ]),
    };
  });
}

function refused(status: number) {
  return { status, madeImage: false, updates: [] };
}

Deno.test({
  name: "generate-channel-avatar",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("a channel admin replaces the picture", async () => {
      assertEquals(await call("admin"), {
        status: 200,
        madeImage: true,
        updates: [[`eq.${CHANNEL}`, `eq.${TENANT}`]],
      });
    });
    await t.step("a caller who is not signed in is refused", async () => {
      assertEquals(await call("nobody"), refused(401));
    });
    await t.step("a user of another tenant is refused", async () => {
      assertEquals(await call("outsider"), refused(403));
      assertEquals(
        await call("outsider", { tenantId: OTHER_TENANT }),
        refused(403),
      );
    });
    await t.step("a member who is not a channel admin is refused", async () => {
      assertEquals(await call("member"), refused(403));
    });
    await t.step("the tenant and a real channel id are required", async () => {
      assertEquals(await call("admin", { tenantId: null }), refused(400));
      assertEquals(await call("admin", { channelId: "user-1" }), refused(403));
    });
  },
});
