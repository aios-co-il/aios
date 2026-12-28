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

/** A trial that answers `granted` and counts how often a call was taken from it. */
function trial(granted: boolean) {
  const state = { taken: 0 };
  return {
    state,
    claim: () => {
      state.taken += 1;
      return Promise.resolve(granted);
    },
  };
}

Deno.test(
  "a call ElevenLabs cannot take is not counted, since OpenAI counts it",
  async () => {
    const { claim, state } = trial(true);
    assertEquals(
      await elevenLabsReply("user", claim, {}, CONFIG, account(100).fetcher),
      { status: 503, body: { error: "elevenlabs_no_credit" } },
    );
    assertEquals(
      await elevenLabsReply("user", claim, {}, null, account(0).fetcher),
      { status: 503, body: { error: "elevenlabs_not_configured" } },
    );
    assertEquals(state.taken, 0);
  },
);

Deno.test("a caller without access gets no signed url", async () => {
  const { claim, state } = trial(false);
  const { fetcher, asked } = account(0);
  assertEquals(await elevenLabsReply("user", claim, {}, CONFIG, fetcher), {
    status: 403,
    body: { error: "elevenlabs_not_allowed" },
  });
  assertEquals(state.taken, 1);
  assertEquals(
    asked.some((url) => url.includes("get-signed-url")),
    false,
  );
});
