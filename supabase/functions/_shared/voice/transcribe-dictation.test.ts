import { assert, assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { SYSTEM_AI_TENANT_ID } from "../openai/resolve-key.ts";
import { transcribeDictation } from "./transcribe-dictation.ts";

const audio = new Blob([new Uint8Array(2048)], { type: "audio/ogg" });

/** A client that knows one name in every table it is asked for. */
function fakeDb(): DbClient {
  const query: Record<string, unknown> = {
    then: (done: (v: unknown) => unknown) =>
      Promise.resolve({ data: [{ name: "וילאסון" }] }).then(done),
  };
  query.select = query.eq = query.limit = () => query;
  return { from: () => query } as unknown as DbClient;
}

/** Runs `work` with Scribe hearing `heard` and OpenRouter and Gemini answering `fixed`. */
async function withEngines<T>(
  heard: string,
  fixed: string,
  work: (forms: Array<FormData>) => Promise<T>,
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
  Object.entries(env).forEach(([k, v]) => Deno.env.set(k, v));
  globalThis.fetch = (input, init) => {
    const url = String(input);
    if (url.includes("elevenlabs")) {
      forms.push(init?.body as FormData);
      return Promise.resolve(Response.json({ text: heard, words: [] }));
    }
    if (url.includes("googleapis")) {
      return Promise.resolve(
        Response.json({ choices: [{ message: { content: fixed } }] }),
      );
    }
    return Promise.resolve(new Response("[]", { status: 404 }));
  };
  try {
    return await work(forms);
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

  await t.step("silence gives null", async () => {
    await withEngines("", "", async () => {
      assertEquals(
        await transcribeDictation(audio, { filename: "a.ogg" }),
        null,
      );
    });
  });
});
