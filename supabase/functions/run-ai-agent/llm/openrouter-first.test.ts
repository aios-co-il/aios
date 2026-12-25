import { assertEquals } from "jsr:@std/assert@1";
import type { LLMTarget } from "./contracts.ts";
import { openRouterBeforeGemini } from "./openrouter-first.ts";

function target(
  label: string,
  provider: LLMTarget["provider"],
  connectionId?: string,
) {
  return {
    url: `https://${label}`,
    key: "k",
    model: label,
    label,
    provider,
    connectionId,
  };
}

const ROUTER = target("openrouter/auto", "openai", "conn-1");

Deno.test("the OpenRouter brain goes in front of Gemini", async () => {
  const chain = [target("claude", "anthropic"), target("gemini", "google")];
  await openRouterBeforeGemini(chain, () => Promise.resolve([ROUTER]));
  assertEquals(
    chain.map((t) => t.label),
    ["claude", "openrouter/auto", "gemini"],
  );
});

Deno.test(
  "no Gemini link, no brain or a failed lookup leaves the chain alone",
  async () => {
    const noGemini = [target("claude", "anthropic")];
    await openRouterBeforeGemini(noGemini, () => Promise.resolve([ROUTER]));
    assertEquals(noGemini.length, 1);

    const noBrain = [target("gemini", "google")];
    await openRouterBeforeGemini(noBrain, () => Promise.resolve([]));
    await openRouterBeforeGemini(noBrain, () =>
      Promise.reject(new Error("down")),
    );
    await openRouterBeforeGemini(noBrain);
    assertEquals(
      noBrain.map((t) => t.label),
      ["gemini"],
    );
  },
);

Deno.test("a brain already in the chain is not added twice", async () => {
  const chain = [ROUTER, target("gemini", "google")];
  await openRouterBeforeGemini(chain, () => Promise.resolve([ROUTER]));
  assertEquals(chain.length, 2);
});
