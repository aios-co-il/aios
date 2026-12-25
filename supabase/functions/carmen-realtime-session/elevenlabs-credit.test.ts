import { assertEquals } from "jsr:@std/assert@1";
import { hasVoiceCredit } from "./elevenlabs-credit.ts";
import { mintElevenLabsSession } from "./elevenlabs-session.ts";
import { ELEVENLABS_VOICES } from "../_shared/carmen/voices/elevenlabs-voices.ts";

const CONFIG = { apiKey: "key", agentId: "agent_1" };

/** Answers the subscription check with this status and body, and anything else with a URL. */
function account(status: number, body: unknown) {
  return (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/v1/user/subscription")) {
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }
    return Promise.resolve(
      new Response(JSON.stringify({ signed_url: "wss://x" }), { status: 200 }),
    );
  };
}

Deno.test("used-up credits send the app to OpenAI", async () => {
  const fetcher = account(200, {
    character_count: 121000,
    character_limit: 121000,
  });
  assertEquals(await hasVoiceCredit(CONFIG, fetcher), false);
  const result = await mintElevenLabsSession(
    CONFIG,
    "prompt",
    ELEVENLABS_VOICES[1],
    fetcher,
  );
  assertEquals(result, {
    ok: false,
    status: 503,
    error: "elevenlabs_no_credit",
  });
});

Deno.test(
  "credit left, or no answer about it, lets the call go ahead",
  async () => {
    assertEquals(
      await hasVoiceCredit(
        CONFIG,
        account(200, { character_count: 10, character_limit: 100 }),
      ),
      true,
    );
    assertEquals(
      await hasVoiceCredit(CONFIG, account(401, { detail: "no" })),
      true,
    );
    assertEquals(await hasVoiceCredit(CONFIG, account(200, {})), true);
    function failing(): Promise<Response> {
      return Promise.reject(new Error("timeout"));
    }
    assertEquals(await hasVoiceCredit(CONFIG, failing), true);
  },
);
