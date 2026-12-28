import { assertEquals } from "jsr:@std/assert@1";
import { withRuntime } from "../testing/served-handler.ts";
import { whisperText } from "./whisper.ts";

const DB = "http://whisper-db.test";

/** The database calls made when Whisper refuses the key for lack of credit. */
async function callsAfterQuotaError(callersKey?: boolean) {
  const calls: Array<string> = [];
  const env = { SUPABASE_URL: DB, SUPABASE_SERVICE_ROLE_KEY: "service" };
  function fakeFetch(input: URL | RequestInfo): Promise<Response> {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === DB) {
      calls.push(url.pathname);
      return Promise.resolve(Response.json([]));
    }
    return Promise.resolve(
      Response.json({ error: { code: "insufficient_quota" } }, { status: 429 }),
    );
  }
  const text = await withRuntime({ env, fetch: fakeFetch }, () =>
    whisperText("sk-test", new Blob(["a"]), { callersKey }),
  );
  assertEquals(text, null);
  return calls;
}

Deno.test("whisperText out of credit", async (t) => {
  await t.step("on AIOS's key alerts David", async () => {
    const calls = await callsAfterQuotaError();
    assertEquals(calls.at(-1), "/rest/v1/rpc/claude_notify_david");
  });

  await t.step(
    "on an org's or a user's key neither alerts nor mutes the AIOS alert",
    async () => {
      assertEquals(await callsAfterQuotaError(true), []);
    },
  );
});
