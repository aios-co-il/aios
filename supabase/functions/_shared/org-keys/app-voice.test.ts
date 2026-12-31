import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../database.types.ts";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";
import { appVoiceKeys } from "./app-voice.ts";

const SUPABASE_URL = "https://db.test";
const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const CALLER = { id: MEMBER, email: "member@example.invalid" };

/** What a member of ORG, whose org chose `source`, runs on in Production when asking for `asked`. */
function voiceOf(source: "aios" | "org" | null, asked?: string) {
  const chosen = [ORG, OTHER].map((tenant_id) => ({
    tenant_id,
    key_source: source,
  }));
  const { fetch } = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_users: [{ id: "m1", tenant_id: ORG, user_id: MEMBER }],
      org_ai_keys: source ? chosen : [],
      tenant_integrations: [
        {
          tenant_id: ORG,
          integration_type: "llm",
          is_active: true,
          settings: { openai_api_key: "org-openai" },
        },
      ],
    },
    rpc: { get_user_tenant_id: () => ORG, is_super_admin: () => false },
  });
  const db = createClient<Database>(SUPABASE_URL, "service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return appVoiceKeys(CALLER, asked, db, "production");
}

Deno.test("a member's voice runs on the keys their org runs on", async () => {
  assertEquals(await voiceOf("aios", ORG), { payer: "aios", tenantId: ORG });
  assertEquals(await voiceOf("aios"), { payer: "aios", tenantId: ORG });
  assertEquals(await voiceOf("org", ORG), {
    payer: "org",
    tenantId: ORG,
    openai: "org-openai",
    elevenLabs: null,
  });
});

Deno.test("an org nobody chose for opens no shared key", async () => {
  assertEquals(await voiceOf(null, ORG), { payer: "none" });
});

Deno.test("naming an org the caller is not in opens no key of it", async () => {
  assertEquals(await voiceOf("aios", OTHER), { payer: "none" });
  assertEquals(await voiceOf("org", OTHER), { payer: "none" });
});
