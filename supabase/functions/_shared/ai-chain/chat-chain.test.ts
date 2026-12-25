import { assertEquals } from "jsr:@std/assert@1";
import { type ChatLink, chainChat } from "./chat-chain.ts";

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
    const original = console.error;
    console.error = (...args: Array<unknown>) => {
      logged.push(String(args[0]));
    };
    try {
      await chainChat("שלום", { links: [link("openrouter", "")] });
    } finally {
      console.error = original;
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
