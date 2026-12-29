import { assertEquals } from "jsr:@std/assert@1";
import { elevenLabsReply } from "./elevenlabs-reply.ts";

const CONFIG = { apiKey: "key", agentId: "agent_1" };

/** An ElevenLabs account with this many credits used, recording every URL asked. */
function account(used: number) {
  const asked: Array<string> = [];
  return {
    asked,
    fetcher: (input: string | URL | Request) => {
      asked.push(String(input instanceof Request ? input.url : input));
      return Promise.resolve(
        new Response(
          JSON.stringify({ character_count: used, character_limit: 100 }),
        ),
      );
    },
  };
}

Deno.test("a call ElevenLabs cannot take answers why", async () => {
  assertEquals(
    await elevenLabsReply(
      "user",
      { allowed: true, config: CONFIG },
      {},
      account(100).fetcher,
    ),
    { status: 503, body: { error: "elevenlabs_no_credit" } },
  );
  assertEquals(
    await elevenLabsReply(
      "user",
      { allowed: true, config: null },
      {},
      account(0).fetcher,
    ),
    { status: 503, body: { error: "elevenlabs_not_configured" } },
  );
});

Deno.test("a caller without access asks ElevenLabs for nothing", async () => {
  const { fetcher, asked } = account(0);
  assertEquals(await elevenLabsReply("user", { allowed: false }, {}, fetcher), {
    status: 403,
    body: { error: "elevenlabs_not_allowed" },
  });
  assertEquals(asked, []);
});
