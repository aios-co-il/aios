import { assertEquals } from "jsr:@std/assert@1";
import { estimateLLMCostUSD } from "./cost.ts";

Deno.test("estimateLLMCostUSD prices openai/gpt-5.4-mini", () => {
  assertEquals(
    estimateLLMCostUSD("openai/gpt-5.4-mini", 1_000_000, 1_000_000),
    5.25,
  );
  assertEquals(estimateLLMCostUSD("gpt-5.4-mini", 2_000_000, 0), 1.5);
});

Deno.test("estimateLLMCostUSD prices gpt-5.4 family members distinctly", () => {
  assertEquals(estimateLLMCostUSD("openai/gpt-5.4", 1_000_000, 0), 2.5);
  assertEquals(estimateLLMCostUSD("openai/gpt-5.4-nano", 0, 1_000_000), 1.25);
});
