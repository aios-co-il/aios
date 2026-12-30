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

const OPENAI = "api.openai.com";
const GOOGLE = "generativelanguage.googleapis.com";

type Org = {
  /** The AI keys saved in the channel's org. */
  keys?: Record<string, string>;
  /** Its row in org_ai_keys, or none when it never chose. */
  source?: "aios" | "org";
  /** The function's OPENAI_API_KEY secret. */
  secret?: string | null;
  /** Engines that answer that they are out of credit. */
  outOfCredit?: Array<string>;
};

/** The answer to this bearer, the image engines called with their key, and the channel updates. */
async function call(
  bearer: string,
  body: Record<string, unknown> = {},
  {
    keys = { openai_api_key: "org-openai" },
    source,
    secret = null,
    ...org
  }: Org = {},
) {
  const engines: Array<[string, string | null]> = [];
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
      org_ai_keys: source ? [{ tenant_id: TENANT, key_source: source }] : [],
      tenant_integrations: [
        llmRow(TENANT, keys),
        llmRow(OTHER_TENANT, { openai_api_key: "other-org-openai" }),
      ],
    },
    rpc: {
      is_super_admin: () => false,
      is_channel_admin: ({ p_channel_id, p_user_id }) =>
        p_channel_id === CHANNEL && p_user_id === users.admin,
    },
    other: (url) =>
      org.outOfCredit?.includes(url.hostname)
        ? Response.json({ error: "engine-detail" }, { status: 402 })
        : picture(url.hostname),
  });
  // The fake has no storage endpoint; an upload just succeeds.
  async function serve(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const { url, headers } = new Request(input, init);
    if (url.startsWith(`${SUPABASE_URL}/storage/`)) {
      return Response.json({ Id: "1", Key: "k" });
    }
    if (!url.startsWith(SUPABASE_URL)) {
      engines.push([
        new URL(url).hostname,
        headers.get("x-goog-api-key") ??
          headers.get("authorization")?.slice(7) ??
          null,
      ]);
    }
    return await http.fetch(input, init);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    OPENAI_API_KEY: secret,
    GEMINI_API_KEY: null,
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
    const answer = await res.text();
    return {
      status: res.status,
      leaksEngineAnswer: answer.includes("engine-detail"),
      engines,
      updates: http.calls
        .filter((c) => c.method === "PATCH")
        .map((c) => [
          c.url.searchParams.get("id"),
          c.url.searchParams.get("tenant_id"),
        ]),
    };
  });
}

/** An org's active AI keys row. */
function llmRow(tenant_id: string, settings: Record<string, string>) {
  return { tenant_id, integration_type: "llm", is_active: true, settings };
}

/** The picture as this engine answers it. */
function picture(engine: string): Response {
  const data = btoa("png");
  return Response.json(
    engine === GOOGLE
      ? { candidates: [{ content: { parts: [{ inlineData: { data } }] } }] }
      : { data: [{ b64_json: data }] },
  );
}

/** The picture was replaced, after calling these engines on these keys. */
function replaced(...engines: Array<[string, string]>) {
  return {
    status: 200,
    leaksEngineAnswer: false,
    engines,
    updates: [[`eq.${CHANNEL}`, `eq.${TENANT}`]],
  };
}

/** The picture stayed as it was, after calling these engines on these keys. */
function refused(status: number, ...engines: Array<[string, string]>) {
  return { status, leaksEngineAnswer: false, engines, updates: [] };
}

Deno.test({
  name: "generate-channel-avatar",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("a channel admin replaces the picture", async () => {
      assertEquals(await call("admin"), replaced([OPENAI, "org-openai"]));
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
    await t.step("an engine out of credit hands over to the next", async () => {
      const keys = {
        openai_api_key: "org-openai",
        google_api_key: "org-google",
      };
      assertEquals(
        await call("admin", {}, { keys, outOfCredit: [OPENAI] }),
        replaced([OPENAI, "org-openai"], [GOOGLE, "org-google"]),
      );
      assertEquals(
        await call("admin", {}, { keys, outOfCredit: [OPENAI, GOOGLE] }),
        refused(500, [OPENAI, "org-openai"], [GOOGLE, "org-google"]),
      );
    });
    await t.step("an org on its own keys never uses AIOS's", async () => {
      const org: Org = { keys: {}, source: "org", secret: "aios-openai" };
      assertEquals(await call("admin", {}, org), refused(503));
    });
    await t.step("an org on AIOS's keys uses AIOS's", async () => {
      const org: Org = { source: "aios", secret: "aios-openai" };
      assertEquals(
        await call("admin", {}, org),
        replaced([OPENAI, "aios-openai"]),
      );
    });
  },
});
