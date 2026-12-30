import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { pickGroupChatId, resolveGroupTenant } from "./group-tenant.ts";

type Row = Record<string, unknown>;

const BOT_ORG = "11111111-1111-4111-8111-111111111111";
const GROUP_ORG = "22222222-2222-4222-8222-222222222222";
const GROUP = "120363000000000001@g.us";
const REGISTERED = { tenant_id: GROUP_ORG, group_chat_id: GROUP };

function tenantOf(tables: Record<string, Array<Row>>, failing = {}) {
  const sb = fakeSupabase(tables, { failing }) as unknown as DbClient;
  return resolveGroupTenant(sb, BOT_ORG, GROUP);
}

Deno.test("resolveGroupTenant", async (t) => {
  await t.step("the org that registered the group", async () => {
    assertEquals(await tenantOf({ whatsapp_groups: [REGISTERED] }), GROUP_ORG);
  });

  await t.step("the bot's own org when it registered it too", async () => {
    const own = { ...REGISTERED, tenant_id: BOT_ORG };
    const tables = { whatsapp_groups: [REGISTERED, own] };
    assertEquals(await tenantOf(tables), BOT_ORG);
  });

  await t.step("the bot's own org when it answers any group", async () => {
    const step = {
      tenant_id: BOT_ORG,
      step_type: "trigger",
      action_type: "carmen_whatsapp_session",
      configuration: { carmen_open_member_groups: true },
    };
    const tables = {
      whatsapp_groups: [REGISTERED],
      automation_flow_steps: [step],
    };
    assertEquals(await tenantOf(tables), BOT_ORG);
  });

  await t.step("the bot's own org when nobody registered it", async () => {
    assertEquals(await tenantOf({}), BOT_ORG);
  });

  await t.step("unknown when a read failed", async () => {
    const tables = { whatsapp_groups: [REGISTERED] };
    for (const table of ["whatsapp_groups", "automation_flow_steps"]) {
      assertEquals(await tenantOf(tables, { [table]: "down" }), null);
    }
  });
});

Deno.test("pickGroupChatId prefers a group id over the sender's phone", () => {
  const raw = { fromRaw: "972500000000", toRaw: "", chatIdRaw: "" };
  assertEquals(pickGroupChatId(raw, { groupId: GROUP }), GROUP);
  assertEquals(pickGroupChatId({ ...raw, toRaw: GROUP }, {}), GROUP);
  assertEquals(pickGroupChatId({ ...raw, chatIdRaw: "123" }, {}), "123");
});

const SUPABASE_URL = "http://group-voice.test";

const LINE = {
  id: "33333333-3333-4333-8333-333333333333",
  tenant_id: BOT_ORG,
  user_id: null,
  integration_type: "manus_wa",
  is_active: true,
  "settings->>instance_id": "inst-1",
  settings: { instance_id: "inst-1" },
  api_key: null,
};

const GROUP_ORG_KEYS = {
  tenant_id: GROUP_ORG,
  integration_type: "llm",
  is_active: true,
  settings: { openai_api_key: "sk-group-org" },
};

const VOICE_NOTE = {
  event: "message",
  instanceId: "inst-1",
  messageId: "wamid-1",
  from: GROUP,
  hasMedia: true,
  media: { kind: "audio", mimetype: "audio/ogg", ptt: true, base64: "AAAA" },
};

/** The AI calls a group's voice note made, when these tables cannot be read. */
async function aiCallsFor(failing: Record<string, string>) {
  const calls: Array<string> = [];
  const db = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: [LINE, GROUP_ORG_KEYS],
      org_ai_keys: [{ tenant_id: GROUP_ORG, key_source: "org" }],
      whatsapp_groups: [REGISTERED],
    },
    failing,
  });
  function fakeFetch(
    input: URL | RequestInfo,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== SUPABASE_URL) {
      const key = request.headers.get("authorization");
      calls.push(`${url.host}${url.pathname} ${key}`);
      return Promise.resolve(Response.json({ text: "שלום" }));
    }
    // The message was handled already, so the webhook stops right after hearing it.
    return url.pathname.endsWith("/processed_webhook_messages")
      ? Promise.resolve(Response.json({ code: "23505" }, { status: 409 }))
      : db.fetch(input, init);
  }
  const env = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service",
    ELEVENLABS_API_KEY: "aios-elevenlabs",
    GEMINI_API_KEY: "aios-gemini",
    OPENAI_API_KEY: "aios-openai",
  };
  const response = await withRuntime({ env, fetch: fakeFetch }, async () => {
    const handler = await servedHandler(new URL("./index.ts", import.meta.url));
    return handler(
      new Request("http://webhook.test", {
        method: "POST",
        body: JSON.stringify(VOICE_NOTE),
      }),
    );
  });
  assertEquals(await response.json(), { received: true, duplicate: true });
  return calls;
}

Deno.test({
  name: "a group's voice note",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "is heard once and tidied, on the keys its org chose",
      async () => {
        assertEquals(await aiCallsFor({}), [
          "api.openai.com/v1/audio/transcriptions Bearer sk-group-org",
          "api.openai.com/v1/chat/completions Bearer sk-group-org",
        ]);
      },
    );

    await t.step("is not heard when its org is unknown", async () => {
      assertEquals(await aiCallsFor({ whatsapp_groups: "down" }), []);
    });
  },
});
