import { assertEquals } from "jsr:@std/assert@1";

const ENV = {
  OPENAI_API_KEY: "sk-test",
  SUPABASE_URL: "https://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};

// ai.ts reads its keys when loaded, so the environment is set before the import.
function setEnv(values: Record<string, string>): () => void {
  const old = Object.keys(values).map(
    (key) => [key, Deno.env.get(key)] as const,
  );
  for (const [key, value] of Object.entries(values)) {
    Deno.env.set(key, value);
  }
  return () => {
    for (const [key, value] of old) {
      if (value === undefined) {
        Deno.env.delete(key);
      } else {
        Deno.env.set(key, value);
      }
    }
  };
}

Deno.test(
  "aiTranscribe falls back to Whisper on AIOS's key when Scribe and Gemini both fail",
  async () => {
    const restoreEnv = setEnv({ ...ENV, ELEVENLABS_API_KEY: "xi-test" });
    const realFetch = globalThis.fetch;
    const urls: Array<string> = [];
    globalThis.fetch = (input) => {
      const url = new URL(input instanceof Request ? input.url : input).href;
      urls.push(url);
      if (url.endsWith("/speech-to-text")) {
        return Promise.resolve(
          Response.json({ detail: "quota" }, { status: 401 }),
        );
      }
      if (url.endsWith("/audio/transcriptions")) {
        return Promise.resolve(Response.json({ text: "שלום" }));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    };
    try {
      const { aiTranscribe } = await import("./ai.ts");
      const text = await aiTranscribe(new Blob([new Uint8Array(10)]));
      assertEquals(text, "שלום");
      assertEquals(
        urls.some((url) => url.endsWith("/audio/transcriptions")),
        true,
      );
    } finally {
      globalThis.fetch = realFetch;
      restoreEnv();
    }
  },
);
