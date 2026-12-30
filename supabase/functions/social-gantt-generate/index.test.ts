import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://gantt-test.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const POST = "33333333-3333-4333-8333-333333333333";
const TOPIC = "winter sale";
const users = {
  member: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  outsider: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
};

/** The status for this bearer and what the model was sent, if it was asked. */
async function call(bearer: string, body: Record<string, unknown>) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users,
    tables: {
      tenant_users: [
        { tenant_id: TENANT, user_id: users.member },
        { tenant_id: OTHER_TENANT, user_id: users.outsider },
      ],
      social_gantt_posts: [
        { id: POST, tenant_id: TENANT, topic: TOPIC, platform: "facebook" },
      ],
    },
    rpc: { is_super_admin: () => false },
    other: () =>
      Response.json({ choices: [{ message: { content: '{"options":[]}' } }] }),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    OPENAI_API_KEY: "openai",
  };
  return await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const res = await handle(
      new Request(SUPABASE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}` },
        body: JSON.stringify(body),
      }),
    );
    await res.body?.cancel();
    const asked = http.calls.find((c) => c.url.hostname === "api.openai.com");
    return {
      status: res.status,
      asked: !!asked,
      namesTopic: JSON.stringify(asked?.body ?? "").includes(TOPIC),
    };
  });
}

function refused(status: number) {
  return {
    status,
    asked: false,
    namesTopic: false,
  };
}

Deno.test({
  name: "social-gantt-generate",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    for (const action of ["generate_copy", "generate_creative_prompt"]) {
      const body = { action, post_id: POST, tenant_id: TENANT };
      await t.step(`${action}: a member uses the tenant's post`, async () => {
        assertEquals(await call("member", body), {
          status: 200,
          asked: true,
          namesTopic: true,
        });
      });
      await t.step(`${action}: other callers are refused`, async () => {
        assertEquals(await call("nobody", body), refused(401));
        assertEquals(await call("outsider", body), refused(403));
      });
      await t.step(
        `${action}: a post of another tenant is not found`,
        async () => {
          assertEquals(
            await call("outsider", { ...body, tenant_id: OTHER_TENANT }),
            refused(400),
          );
        },
      );
      await t.step(`${action}: the prompt works without a post`, async () => {
        const own = await call("member", {
          action,
          tenant_id: TENANT,
          prompt: "summer",
        });
        assertEquals(own, { status: 200, asked: true, namesTopic: false });
      });
    }
  },
});
