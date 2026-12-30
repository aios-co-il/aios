import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://prompts-test.supabase.co";
const toolCall = { function: { arguments: '{"prompts":[]}' } };

/** The status for this bearer and whether the model was asked. */
async function call(bearer: string) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { member: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
    other: () =>
      Response.json({ choices: [{ message: { tool_calls: [toolCall] } }] }),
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
        body: JSON.stringify({ brand_name: "Acme" }),
      }),
    );
    await res.body?.cancel();
    return {
      status: res.status,
      asked: http.calls.some((c) => c.url.hostname === "api.openai.com"),
    };
  });
}

Deno.test({
  name: "generate-ai-prompts answers signed-in users only",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    assertEquals(await call("member"), { status: 200, asked: true });
    assertEquals(await call("nobody"), { status: 401, asked: false });
  },
});
