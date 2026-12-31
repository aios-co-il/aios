import { assertEquals } from "jsr:@std/assert@1";
import type { AppVoiceKeys } from "../_shared/org-keys/app-voice.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { elevenLabsCallAccess, openAiCallKey } from "./call-keys.ts";

const CALLER = { id: "user", email: "dani@example.invalid" };

const AGENT = { agentId: "org-agent", voices: { dalit: "d" } };
const OWN = { payer: "org" as const, openai: "o" };

/** What a call starts on when the member's personal key and the org's choice are these. */
function callOn(personal: string | null, shared: AppVoiceKeys) {
  return openAiCallKey(CALLER, "t1", {
    personal: () => Promise.resolve(personal),
    shared: () => Promise.resolve(shared),
    aios: () => Promise.resolve("aios-openai"),
  });
}

Deno.test("a personal key comes before the org's choice", async () => {
  assertEquals(await callOn("mine", { payer: "aios", tenantId: "t1" }), {
    ok: true,
    key: "mine",
    payer: "personal",
  });
});

Deno.test("a call runs on the keys the org runs on", async () => {
  assertEquals(await callOn(null, { payer: "aios", tenantId: "t1" }), {
    ok: true,
    key: "aios-openai",
    payer: "aios",
  });
  assertEquals(
    await callOn(null, {
      payer: "org",
      tenantId: "t1",
      openai: "org-openai",
      elevenLabs: null,
    }),
    { ok: true, key: "org-openai", payer: "org" },
  );
});

Deno.test(
  "an org on its own keys without an OpenAI one is told so, not moved to AIOS's",
  async () => {
    const answer = await callOn(null, {
      payer: "org",
      tenantId: "t1",
      openai: null,
      elevenLabs: "xi",
    });
    assertEquals(answer.ok, false);
    if (!answer.ok) {
      assertEquals(answer.status, 403);
      assertEquals(answer.refusal.error, "org_key_missing");
      assertEquals(answer.refusal.message.includes("OpenAI"), true);
    }
  },
);

Deno.test("without a shared key a member needs a personal one", async () => {
  const answer = await callOn(null, { payer: "none" });
  assertEquals(!answer.ok && answer.refusal.error, "personal_key_required");
});

Deno.test(
  "a call runs on AIOS's ElevenLabs agent or on the org's own, never mixed",
  () =>
    withRuntime(
      {
        env: { ELEVENLABS_API_KEY: "xi", ELEVENLABS_CARMEN_AGENT_ID: "agent" },
        fetch,
      },
      async () => {
        function access(shared: AppVoiceKeys) {
          return elevenLabsCallAccess(
            CALLER,
            "t1",
            () => Promise.resolve(shared),
            (id) => Promise.resolve(id === "t1" ? AGENT : null),
          );
        }
        assertEquals(await access({ payer: "aios", tenantId: "t1" }), {
          allowed: true,
          config: { apiKey: "xi", agentId: "agent" },
        });
        assertEquals(
          await access({ ...OWN, tenantId: "t1", elevenLabs: "own" }),
          { allowed: true, config: { apiKey: "own", ...AGENT } },
        );
        for (const without of [
          { ...OWN, tenantId: "t2", elevenLabs: "own" },
          { ...OWN, tenantId: "t1", elevenLabs: null },
        ]) {
          assertEquals(await access(without), { allowed: true, config: null });
        }
        assertEquals(await access({ payer: "none" }), { allowed: false });
      },
    ),
);
