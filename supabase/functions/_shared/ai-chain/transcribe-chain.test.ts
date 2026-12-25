import { assertEquals } from "jsr:@std/assert@1";
import { transcribeAudio } from "./transcribe-chain.ts";

const audio = new Blob([new Uint8Array(12 * 1024 * 10)], { type: "audio/ogg" });

Deno.test("transcribeAudio", async (t) => {
  await t.step(
    "Scribe answers in Hebrew and Gemini is not called",
    async () => {
      const calls: Array<{ url: string; form?: FormData }> = [];
      const result = await transcribeAudio(audio, {
        elevenLabsKey: "el",
        geminiKey: () => Promise.resolve("g"),
        fetchImpl: (url, init) => {
          calls.push({ url: String(url), form: init?.body as FormData });
          return Promise.resolve(
            Response.json({ text: " שלום דָּוִד ", words: [{ end: 1800 }] }),
          );
        },
      });
      assertEquals(calls.length, 1);
      assertEquals(calls[0].url, "https://api.elevenlabs.io/v1/speech-to-text");
      assertEquals(calls[0].form?.get("model_id"), "scribe_v2");
      assertEquals(calls[0].form?.get("language_code"), "he");
      assertEquals(result, {
        text: "שלום דָּוִד",
        model: "scribe_v2",
        costUsd: 0.1,
      });
    },
  );

  await t.step(
    "a second language and names go to Scribe v3, at the keyterms price",
    async () => {
      let form: FormData | undefined;
      const result = await transcribeAudio(audio, {
        elevenLabsKey: "el",
        secondaryLanguages: ["en"],
        keyterms: ["כרמן", "Detailit"],
        fetchImpl: (_url, init) => {
          form = init?.body as FormData;
          return Promise.resolve(
            Response.json({ text: "hello", words: [{ end: 3600 }] }),
          );
        },
      });
      assertEquals(form?.get("model_id"), "scribe_v3");
      assertEquals(form?.get("language_code"), "he");
      assertEquals(form?.getAll("secondary_language_codes"), ["en"]);
      assertEquals(form?.getAll("keyterms"), ["כרמן", "Detailit"]);
      assertEquals(result, {
        text: "hello",
        model: "scribe_v3",
        costUsd: 0.25,
      });
    },
  );

  await t.step("a failed Scribe falls back to Gemini", async () => {
    const urls: Array<string> = [];
    const result = await transcribeAudio(audio, {
      elevenLabsKey: "el",
      geminiKey: () => Promise.resolve("g"),
      fetchImpl: (url) => {
        urls.push(String(url));
        if (String(url).includes("elevenlabs")) {
          return Promise.resolve(new Response("quota", { status: 401 }));
        }
        return Promise.resolve(
          Response.json({
            candidates: [{ content: { parts: [{ text: "שלום" }] } }],
          }),
        );
      },
    });
    assertEquals(urls.length, 2);
    assertEquals(result?.text, "שלום");
    assertEquals(result?.model, "gemini-2.5-flash");
  });

  await t.step("no engine gives null, and OpenAI is never called", async () => {
    const urls: Array<string> = [];
    const result = await transcribeAudio(audio, {
      elevenLabsKey: "",
      geminiKey: () => Promise.resolve(""),
      fetchImpl: (url) => {
        urls.push(String(url));
        return Promise.resolve(new Response("", { status: 500 }));
      },
    });
    assertEquals(result, null);
    assertEquals(
      urls.filter((u) => u.includes("openai")),
      [],
    );
  });
});
