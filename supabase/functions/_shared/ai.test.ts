import { assertEquals } from "jsr:@std/assert@1";

const ENV = {
  OPENAI_API_KEY: "sk-test",
  SUPABASE_URL: "https://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};

Deno.test("aiChat", async (t) => {
  await t.step(
    "logs the usage under the caller's tenant and source and reports its cost",
    async () => {
      const restoreEnv = setEnv(ENV);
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
        assertEquals(costs, [0.00045]);
        assertEquals(log?.body, {
          source: "manager_round:chat",
          model: "gpt-4o-mini",
          tokens_in: 1_000,
          tokens_out: 500,
          cost_usd: 0.00045,
          tenant_id: "tenant-1",
        });
      } finally {
        globalThis.fetch = realFetch;
        restoreEnv();
      }
    },
  );
});

Deno.test("aiTranscribe", async (t) => {
  await t.step(
    "sends Hebrew language to Whisper without code-switch hint",
    async () => {
      const restoreEnv = setEnv(ENV);
      const realFetch = globalThis.fetch;
      let whisperBody: FormData | null = null;
      globalThis.fetch = (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input).href;
        if (
          url.endsWith("/audio/transcriptions") &&
          init?.body instanceof FormData
        ) {
          whisperBody = init.body;
          return Promise.resolve(Response.json({ text: "שלום" }));
        }
        return Promise.resolve(new Response(null, { status: 204 }));
      };
      try {
        const { aiTranscribe } = await import("./ai.ts");
        const text = await aiTranscribe(new Blob([new Uint8Array(10)]), {
          language: "he",
        });
        assertEquals(text, "שלום");
        assertEquals(whisperBody?.get("language"), "he");
        assertEquals(whisperBody?.get("prompt"), null);
      } finally {
        globalThis.fetch = realFetch;
        restoreEnv();
      }
    },
  );

  await t.step(
    "logs Whisper's error status and body and alerts David once on insufficient_quota (aios#1672)",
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

        const text = await aiTranscribe(new Blob([new Uint8Array(10)]));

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

Deno.test("resolveOpenAIKey uses only the system secret", async (t) => {
  await t.step(
    "never reads a tenant's llm integration, and logs once when the secret is missing",
    async () => {
      const restoreEnv = setEnv({
        OPENAI_API_KEY: "",
        SUPABASE_URL: "https://db.test",
        SUPABASE_SERVICE_ROLE_KEY: "service-test",
      });
      const realFetch = globalThis.fetch;
      const realError = console.error;
      const errors: Array<string> = [];
      let fetches = 0;
      console.error = (...args: Array<unknown>) =>
        errors.push(JSON.stringify(args));
      globalThis.fetch = () => {
        fetches += 1;
        return Promise.resolve(
          Response.json([{ settings: { openai_api_key: "sk-other-org" } }]),
        );
      };
      try {
        const { resolveOpenAIKey, hasAiKey } =
          await import("./ai.ts?no-env-key");
        assertEquals(await resolveOpenAIKey(), null);
        assertEquals(await resolveOpenAIKey(), null);
        assertEquals(await hasAiKey(), false);
        assertEquals(fetches, 0);
        assertEquals(
          errors.filter((e) => e.includes("OPENAI_API_KEY is not set")).length,
          1,
        );
      } finally {
        globalThis.fetch = realFetch;
        console.error = realError;
        restoreEnv();
      }
    },
  );
  await t.step("returns the secret when it is set", async () => {
    const restoreEnv = setEnv({ ...ENV, OPENAI_API_KEY: " sk-system " });
    try {
      const { resolveOpenAIKey } = await import("./ai.ts?with-env-key");
      assertEquals(await resolveOpenAIKey(), "sk-system");
    } finally {
      restoreEnv();
    }
  });
});

Deno.test("aiDiarizeTranscribe", async (t) => {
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
