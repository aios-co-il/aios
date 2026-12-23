import { assertEquals } from "jsr:@std/assert@1";

const ENV = {
  OPENAI_API_KEY: "sk-test",
  SUPABASE_URL: "https://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};

Deno.test("aiChat", async (t) => {
  await t.step(
    "runs on Gemini, logs the usage under the caller's tenant and source and reports its cost",
    async () => {
      const restoreEnv = setEnv({ ...ENV, GEMINI_API_KEY: "gemini-test" });
      const realFetch = globalThis.fetch;
      const posts: Array<{ url: string; body: unknown }> = [];
      globalThis.fetch = (input, init) => {
        posts.push({
          url: new URL(input instanceof Request ? input.url : input).href,
          body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
        });
        return Promise.resolve(
          Response.json({
            choices: [{ message: { content: '{"ok":true}' } }],
            usage: { prompt_tokens: 1_000, completion_tokens: 500 },
          }),
        );
      };
      try {
        // ai.ts reads its keys when loaded, so it is loaded after setEnv.
        const { aiChat } = await import("./ai.ts");
        const costs: Array<number> = [];
        const text = await aiChat("prompt", {
          jsonMode: true,
          tenantId: "tenant-1",
          source: "manager_round:chat",
          onUsage: (usage) => costs.push(usage.costUsd),
        });
        const log = posts.find((post) => post.url.endsWith("/ai_usage_log"));
        assertEquals(text, '{"ok":true}');
        assertEquals(costs, [0.0003]);
        assertEquals(log?.body, {
          source: "manager_round:chat",
          model: "google/gemini-2.5-flash-lite",
          tokens_in: 1_000,
          tokens_out: 500,
          cost_usd: 0.0003,
          tenant_id: "tenant-1",
        });
        assertEquals(
          posts.filter((post) => post.url.includes("api.openai.com")),
          [],
        );
      } finally {
        globalThis.fetch = realFetch;
        restoreEnv();
      }
    },
  );
});

Deno.test("aiTranscribe", async (t) => {
  await t.step(
    "sends Hebrew to ElevenLabs Scribe and never to OpenAI",
    async () => {
      const restoreEnv = setEnv({ ...ENV, ELEVENLABS_API_KEY: "xi-test" });
      const realFetch = globalThis.fetch;
      const urls: Array<string> = [];
      let scribeBody: FormData | undefined;
      globalThis.fetch = (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input).href;
        urls.push(url);
        if (url.endsWith("/speech-to-text") && init?.body instanceof FormData) {
          scribeBody = init.body;
          return Promise.resolve(
            Response.json({ text: "שלום", words: [{ end: 2 }] }),
          );
        }
        return Promise.resolve(new Response(null, { status: 204 }));
      };
      try {
        const { aiTranscribe } = await import("./ai.ts");
        const text = await aiTranscribe(new Blob([new Uint8Array(10)]), {
          language: "he",
        });
        assertEquals(text, "שלום");
        assertEquals(scribeBody?.get("language_code"), "he");
        assertEquals(scribeBody?.get("model_id"), "scribe_v2");
        assertEquals(
          urls.filter((url) => url.includes("openai.com")),
          [],
        );
      } finally {
        globalThis.fetch = realFetch;
        restoreEnv();
      }
    },
  );

  await t.step(
    "on the caller's own key, logs Whisper's error status and body and alerts David once on insufficient_quota (aios#1672)",
    async () => {
      const restoreEnv = setEnv(ENV);
      const realFetch = globalThis.fetch;
      const realError = console.error;
      const errors: Array<string> = [];
      const posts: Array<{ url: string; body: unknown }> = [];
      console.error = (...args: Array<unknown>) => {
        errors.push(JSON.stringify(args));
      };
      globalThis.fetch = (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input).href;
        posts.push({
          url,
          body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
        });
        if (url.endsWith("/audio/transcriptions")) {
          return Promise.resolve(
            Response.json(
              { error: { code: "insufficient_quota", message: "quota" } },
              { status: 429 },
            ),
          );
        }
        if (url.includes("/integration_alerts_log?")) {
          return Promise.resolve(Response.json([]));
        }
        return Promise.resolve(new Response(null, { status: 204 }));
      };
      try {
        const { aiTranscribe } = await import("./ai.ts");

        // The caller's own OpenAI key keeps Whisper, billed to that caller.
        const text = await aiTranscribe(new Blob([new Uint8Array(10)]), {
          key: "sk-test",
        });

        const notify = posts.find((post) =>
          post.url.endsWith("/rpc/claude_notify_david"),
        );
        assertEquals(text, null);
        assertEquals(
          errors.some(
            (e) =>
              e.includes("[whisper] error response") &&
              e.includes("429") &&
              e.includes("insufficient_quota") &&
              !e.includes("sk-test"),
          ),
          true,
        );
        assertEquals(typeof notify, "object");
      } finally {
        globalThis.fetch = realFetch;
        console.error = realError;
        restoreEnv();
      }
    },
  );
});

Deno.test("aiDiarizeTranscribe", async (t) => {
  await t.step("logs only safe fields when Scribe HTTP fails", async () => {
    const restoreEnv = setEnv({ ...ENV, ELEVENLABS_API_KEY: "xi-test" });
    const realFetch = globalThis.fetch;
    const errors: Array<Array<unknown>> = [];
    const prevError = console.error;
    console.error = (...args: Array<unknown>) => {
      errors.push(args);
    };
    globalThis.fetch = () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            secret: "api-key-leak",
            signed_url: "https://x?token=abc",
          }),
          { status: 502 },
        ),
      );
    try {
      const { aiDiarizeTranscribe } = await import("./ai.ts");
      const result = await aiDiarizeTranscribe(new Blob(["audio"]));
      assertEquals(result, null);
      assertEquals(errors.length, 1);
      const line = errors[0].join(" ");
      assertEquals(line.includes("502"), true);
      assertEquals(line.includes("api-key-leak"), false);
      assertEquals(line.includes("token="), false);
    } finally {
      globalThis.fetch = realFetch;
      console.error = prevError;
      restoreEnv();
    }
  });

  await t.step("logs the Scribe usage priced by audio length", async () => {
    const restoreEnv = setEnv({ ...ENV, ELEVENLABS_API_KEY: "xi-test" });
    const realFetch = globalThis.fetch;
    const posts: Array<{ url: string; body: unknown }> = [];
    globalThis.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input).href;
      posts.push({
        url,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
      });
      return Promise.resolve(
        Response.json({
          words: [
            { text: "שלום", start: 0, end: 900, speaker_id: "speaker_0" },
            { text: " דני", start: 1700, end: 1800, speaker_id: "speaker_1" },
          ],
        }),
      );
    };
    try {
      const { aiDiarizeTranscribe } = await import("./ai.ts");

      const segments = await aiDiarizeTranscribe(new Blob(["audio"]));

      const log = posts.find((post) => post.url.endsWith("/ai_usage_log"));
      assertEquals(segments?.length, 2);
      assertEquals(log?.body, {
        source: "aiDiarizeTranscribe",
        model: "scribe_v2",
        cost_usd: 0.1,
        meta: { bytes: 5, seconds: 1800, estimated: true },
      });
    } finally {
      globalThis.fetch = realFetch;
      restoreEnv();
    }
  });
});

/** Sets environment variables; the returned function restores the old values. */
function setEnv(values: Record<string, string>): () => void {
  const old: Array<[string, string | undefined]> = Object.keys(values).map(
    (key) => [key, Deno.env.get(key)],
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
