import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { keysDb } from "../org-keys/keys-db.test-fixture.ts";
import { OrgKeyMissingError } from "../org-keys/missing-key.ts";
import type { DbClient } from "../supabase-clients.ts";
import { SYSTEM_AI_TENANT_ID } from "../openai/resolve-key.ts";
import { transcribeDictation } from "./transcribe-dictation.ts";

const audio = new Blob([new Uint8Array(2048)], { type: "audio/ogg" });

/** A client that knows one name in every table it is asked for, of an org nobody chose keys for. */
function fakeDb(): DbClient {
  const query: Record<string, unknown> = {
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (done: (v: unknown) => unknown) =>
      Promise.resolve({ data: [{ name: "וילאסון" }] }).then(done),
  };
  query.select = query.eq = query.order = query.limit = () => query;
  return { from: () => query } as unknown as DbClient;
}

/** Runs `work` with Scribe hearing `heard` and OpenRouter and Gemini answering `fixed`. */
async function withEngines<T>(
  heard: string,
  fixed: string,
  work: (
    forms: Array<FormData>,
    openAiKeys: Array<string | null>,
  ) => Promise<T>,
): Promise<T> {
  const env = {
    ELEVENLABS_API_KEY: "el",
    GEMINI_API_KEY: "g",
    SUPABASE_URL: "http://localhost",
    SUPABASE_SERVICE_ROLE_KEY: "service",
  };
  const before = Object.keys(env).map((k) => [k, Deno.env.get(k)] as const);
  const realFetch = globalThis.fetch;
  const forms: Array<FormData> = [];
  const openAiKeys: Array<string | null> = [];
  Object.entries(env).forEach(([k, v]) => Deno.env.set(k, v));
  globalThis.fetch = (input, init) => {
    const url = String(input);
    if (url.includes("elevenlabs")) {
      forms.push(init?.body as FormData);
      return Promise.resolve(Response.json({ text: heard, words: [] }));
    }
    if (url === "https://api.openai.com/v1/chat/completions") {
      openAiKeys.push(new Headers(init?.headers).get("authorization"));
      return Promise.resolve(
        Response.json({ choices: [{ message: { content: fixed } }] }),
      );
    }
    if (url.includes("api.openai.com")) {
      openAiKeys.push(new Headers(init?.headers).get("authorization"));
      return Promise.resolve(Response.json({ text: heard }));
    }
    if (url.includes("googleapis")) {
      return Promise.resolve(
        Response.json({ choices: [{ message: { content: fixed } }] }),
      );
    }
    return Promise.resolve(new Response("[]", { status: 404 }));
  };
  try {
    return await work(forms, openAiKeys);
  } finally {
    globalThis.fetch = realFetch;
    for (const [k, v] of before) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
}

Deno.test("transcribeDictation", async (t) => {
  await t.step(
    "an org with the live correction: names and English to the engine, both texts back",
    async () => {
      await withEngines(
        "מה קורה עם וילה סול",
        "מה קורה עם וילאסון",
        async (forms) => {
          const dictation = await transcribeDictation(audio, {
            filename: "a.ogg",
            supabase: fakeDb(),
            tenantId: SYSTEM_AI_TENANT_ID,
            recentMessages: () => Promise.reject(new Error("down")),
          });
          assertEquals(dictation, {
            text: "מה קורה עם וילאסון",
            original: "מה קורה עם וילה סול",
          });
          assertEquals(forms[0].getAll("secondary_language_codes"), ["en"]);
          assert(forms[0].getAll("keyterms").includes("וילאסון"));
        },
      );
    },
  );

  await t.step(
    "any other org: the same request to the engine as before",
    async () => {
      await withEngines("שלום", "שלום", async (forms) => {
        let read = false;
        await transcribeDictation(audio, {
          filename: "a.ogg",
          supabase: fakeDb(),
          tenantId: "33333333-3333-4333-8333-333333333333",
          recentMessages: () => {
            read = true;
            return Promise.resolve([]);
          },
        });
        assertEquals(forms[0].get("model_id"), "scribe_v2");
        assertEquals(forms[0].getAll("keyterms"), []);
        assertEquals(read, false);
      });
    },
  );

  await t.step(
    "an org on its own keys: heard and corrected on its OpenAI key alone, and an error without one",
    async () => {
      await withEngines(
        "שלום זומי",
        "שלום, זומי",
        async (forms, openAiKeys) => {
          const source = { filename: "a.ogg", tenantId: SYSTEM_AI_TENANT_ID };
          function heardWith(settings: Record<string, unknown>) {
            const { db } = keysDb({
              [SYSTEM_AI_TENANT_ID]: { source: "org", settings },
            });
            return transcribeDictation(audio, { ...source, supabase: db });
          }
          assertEquals(await heardWith({ openai_api_key: "sk-org" }), {
            text: "שלום, זומי",
            original: "שלום זומי",
          });
          await assertRejects(
            () => heardWith({}),
            OrgKeyMissingError,
            "OpenAI",
          );
          assertEquals(
            [openAiKeys, forms.length],
            [["Bearer sk-org", "Bearer sk-org"], 0],
          );
        },
      );
    },
  );

  await t.step("silence gives null", async () => {
    await withEngines("", "", async () => {
      assertEquals(
        await transcribeDictation(audio, { filename: "a.ogg" }),
        null,
      );
    });
  });
});
