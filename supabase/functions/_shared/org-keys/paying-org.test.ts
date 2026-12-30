import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { aiChat, aiEmbed } from "../ai.ts";
import { withRuntime } from "../testing/served-handler.ts";
import { keysDb } from "./keys-db.test-fixture.ts";
import { mediaKeys, requireKey } from "./media-keys.ts";
import { OrgKeyMissingError } from "./missing-key.ts";
import { ownChatLinks } from "./paying-org.ts";

const ORG = "33333333-3333-4333-8333-333333333333";
const env = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  OPENAI_API_KEY: "sk-aios",
  GEMINI_API_KEY: "g-aios",
  ELEVENLABS_API_KEY: "el-aios",
};

/** Runs `work` where ORG runs on `settings`, or on AIOS's keys for null; gives back the keys used. */
async function keysUsed(
  settings: Record<string, unknown> | null,
  work: () => Promise<unknown>,
  orgRead: () => Response = () =>
    Response.json(settings ? [{ key_source: "org" }] : []),
): Promise<Array<string>> {
  const used: Array<string> = [];
  function answer(input: RequestInfo | URL, init?: RequestInit) {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.pathname.endsWith("/org_ai_keys")) {
      assertEquals(url.searchParams.get("tenant_id"), `eq.${ORG}`);
      return orgRead();
    }
    if (url.pathname.endsWith("/tenant_integrations")) {
      const orgs = url.searchParams.get("tenant_id") === `eq.${ORG}`;
      return Response.json(orgs && settings ? [{ settings }] : []);
    }
    if (url.hostname !== "supabase.test") {
      used.push(
        `${url.hostname} ${request.headers.get("authorization")?.slice(7)}`,
      );
      return Response.json({
        choices: [{ message: { content: "ok" } }],
        data: [{ embedding: [1] }],
      });
    }
    return Response.json([]);
  }
  await withRuntime(
    { env, fetch: (...args) => Promise.resolve(answer(...args)) },
    work,
  );
  return used;
}

Deno.test("aiChat and aiEmbed on the org that pays", async (t) => {
  const chat = () => aiChat("hi", { paidBy: ORG });
  const embed = () => aiEmbed("hi", { paidBy: ORG });

  await t.step("an org on its own keys: its keys", async () => {
    const own = { openai_api_key: "sk-org" };
    assertEquals(await keysUsed(own, chat), ["api.openai.com sk-org"]);
    assertEquals(await keysUsed(own, embed), ["api.openai.com sk-org"]);
  });

  await t.step("without a key of its own: no call at all", async () => {
    assertEquals(await keysUsed({}, chat), []);
    assertEquals(await keysUsed({}, embed), []);
  });

  await t.step("an org that did not choose its own: AIOS's", async () => {
    assertEquals(await keysUsed(null, chat), [
      "generativelanguage.googleapis.com g-aios",
    ]);
    assertEquals(await keysUsed(null, embed), ["api.openai.com sk-aios"]);
  });

  await t.step("its choice cannot be read: AIOS's are not used", async () => {
    const down = () => Response.json({ message: "down" }, { status: 500 });
    for (const work of [chat, embed]) {
      const used = await keysUsed(null, () => work().catch(() => null), down);
      assertEquals(used, []);
    }
  });
});

Deno.test("an org's light chat runs only on keys it saved", async () => {
  const links = ownChatLinks({
    openai_api_key: " sk-org ",
    google_api_key: "",
  });
  assertEquals(
    links.map(({ provider }) => provider),
    ["openai"],
  );
  assertEquals(await links[0].key(), "sk-org");
  assertEquals(ownChatLinks({}), []);
});

Deno.test("mediaKeys", async (t) => {
  await t.step("an org on its own keys gets them alone", async () => {
    await withRuntime({ env, fetch: globalThis.fetch }, async () => {
      const { db } = keysDb({
        [ORG]: { source: "org", settings: { openai_api_key: "sk-org" } },
      });
      const keys = await mediaKeys(db, ORG);
      assertEquals(keys, {
        openai: "sk-org",
        elevenLabs: null,
        ownKeys: true,
      });
      assertEquals(requireKey(keys, "OpenAI"), "sk-org");
      assertThrows(
        () => requireKey(keys, "ElevenLabs"),
        OrgKeyMissingError,
        "ElevenLabs",
      );
    });
  });

  await t.step("any other org gets AIOS's", async () => {
    await withRuntime({ env, fetch: globalThis.fetch }, async () => {
      assertEquals(await mediaKeys(keysDb({}).db, ORG), {
        openai: "sk-aios",
        elevenLabs: "el-aios",
        ownKeys: false,
      });
    });
  });
});
