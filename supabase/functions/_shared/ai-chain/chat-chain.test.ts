import { assertEquals } from "jsr:@std/assert@1";
import { CHAT_CHAIN, type ChatLink, chainChat } from "./chat-chain.ts";

function link(provider: ChatLink["provider"], key: string): ChatLink {
  return {
    provider,
    url: `https://${provider}.test/chat`,
    model: `${provider}-model`,
    usdPerM: [1, 2],
    key: () => Promise.resolve(key),
  };
}

function answer(text: string): Response {
  return Response.json({
    choices: [{ message: { content: text } }],
    usage: { prompt_tokens: 1_000_000, completion_tokens: 500_000 },
  });
}

Deno.test("the internal chain ends on OpenAI", () => {
  assertEquals(
    CHAT_CHAIN.map((link) => link.provider),
    ["openrouter", "google", "openai"],
  );
});

Deno.test("chainChat", async (t) => {
  await t.step(
    "Gemini answers first and OpenRouter is not called",
    async () => {
      const urls: Array<string> = [];
      const result = await chainChat("שלום", {
        links: [link("google", "g"), link("openrouter", "o")],
        fetchImpl: (url) => {
          urls.push(String(url));
          return Promise.resolve(answer("היי"));
        },
      });
      assertEquals(urls, ["https://google.test/chat"]);
      assertEquals(result?.text, "היי");
      assertEquals(result?.model, "google/google-model");
      assertEquals(result?.costUsd, 2);
    },
  );

  await t.step(
    "a refused Gemini (402) falls through to OpenRouter",
    async () => {
      const result = await chainChat("שלום", {
        links: [link("google", "g"), link("openrouter", "o")],
        fetchImpl: (url) =>
          Promise.resolve(
            String(url).includes("google")
              ? new Response("credits depleted", { status: 402 })
              : answer("מ-OpenRouter"),
          ),
      });
      assertEquals(result?.text, "מ-OpenRouter");
      assertEquals(result?.model, "openrouter/openrouter-model");
    },
  );

  await t.step(
    "a link without a key is skipped, and no link gives null",
    async () => {
      const urls: Array<string> = [];
      const result = await chainChat("שלום", {
        links: [link("google", ""), link("openrouter", "")],
        fetchImpl: (url) => {
          urls.push(String(url));
          return Promise.resolve(answer("x"));
        },
      });
      assertEquals(urls, []);
      assertEquals(result, null);
    },
  );

  await t.step("a skipped link without a key is logged", async () => {
    const logged: Array<string> = [];
    const original = console.info;
    console.info = (...args: Array<unknown>) => {
      logged.push(String(args[0]));
    };
    try {
      await chainChat("שלום", { links: [link("openrouter", "")] });
    } finally {
      console.info = original;
    }
    assertEquals(logged, ["[ai-chain] openrouter skipped: no key"]);
  });

  await t.step("json mode asks each provider for a JSON object", async () => {
    let body: Record<string, unknown> = {};
    await chainChat("{}", {
      jsonMode: true,
      links: [link("google", "g")],
      fetchImpl: (_url, init) => {
        body = JSON.parse(String(init?.body));
        return Promise.resolve(answer("{}"));
      },
    });
    assertEquals(body.response_format, { type: "json_object" });
  });
});

Deno.test("chainChat over Anthropic", async (t) => {
  const links = [link("anthropic", "a"), link("openai", "o")];

  await t.step(
    "sends a Messages request and reads its text and usage",
    async () => {
      let sent: { headers: Headers; body: Record<string, unknown> } | undefined;
      const result = await chainChat("שלום", {
        links,
        fetchImpl: (_url, init) => {
          sent = {
            headers: new Headers(init?.headers),
            body: JSON.parse(String(init?.body)),
          };
          return Promise.resolve(
            Response.json({
              content: [{ type: "text", text: "היי" }],
              stop_reason: "end_turn",
              usage: { input_tokens: 1_000_000, output_tokens: 500_000 },
            }),
          );
        },
      });
      assertEquals(sent?.headers.get("x-api-key"), "a");
      assertEquals(sent?.headers.get("anthropic-version"), "2023-06-01");
      assertEquals(sent?.headers.get("authorization"), null);
      assertEquals(sent?.body.thinking, { type: "disabled" });
      assertEquals(result?.text, "היי");
      assertEquals(result?.costUsd, 2);
    },
  );

  await t.step("a refusal or a cut answer goes to the next link", async () => {
    for (const stop_reason of ["refusal", "max_tokens"]) {
      const result = await chainChat("שלום", {
        links,
        fetchImpl: (url) =>
          Promise.resolve(
            String(url).includes("anthropic")
              ? Response.json({
                  content: [{ type: "text", text: "חצי" }],
                  stop_reason,
                })
              : answer("שלם"),
          ),
      });
      assertEquals(result?.text, "שלם");
    }
  });

  await t.step("a stalled link hands over at its deadline", async () => {
    const result = await chainChat("שלום", {
      links,
      linkTimeoutMs: 20,
      fetchImpl: (url, init) =>
        String(url).includes("anthropic")
          ? new Promise((_, reject) =>
              init?.signal?.addEventListener("abort", () =>
                reject(init.signal?.reason),
              ),
            )
          : Promise.resolve(answer("מהשני")),
    });
    assertEquals(result?.text, "מהשני");
  });
});
