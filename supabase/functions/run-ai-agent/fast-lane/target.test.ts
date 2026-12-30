import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { fastLaneTargets } from "./target.ts";

const ROUTER = {
  url: "https://openrouter.ai/api/v1/chat/completions",
  key: "k",
  model: "openrouter/auto",
  label: "openrouter/auto",
};

/** A tenant whose llm integration holds [settings]. */
function tenantWith(settings: Record<string, string>): DbClient {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => query,
    maybeSingle: () => Promise.resolve({ data: { settings }, error: null }),
  };
  return { from: () => query } as unknown as DbClient;
}

Deno.test(
  "OpenAI comes first, then the org's OpenRouter brain, then Gemini",
  async () => {
    const targets = await fastLaneTargets(
      tenantWith({ openai_api_key: "o", google_api_key: "g" }),
      "tenant",
      () => Promise.resolve([ROUTER]),
    );
    assertEquals(
      targets.map((t) => t.label),
      [
        "openai/gpt-5.4-mini",
        "openrouter/auto",
        "google/gemini-3-flash-preview",
      ],
    );
  },
);

Deno.test(
  "without an OpenRouter brain the lane falls to the OpenAI key",
  async () => {
    const targets = await fastLaneTargets(
      tenantWith({ openai_api_key: "o" }),
      "tenant",
      () => Promise.resolve([]),
    );
    assertEquals(
      targets.map((t) => t.label),
      ["openai/gpt-5.4-mini"],
    );
  },
);

Deno.test(
  "a failed OpenRouter lookup still leaves the tenant's models",
  async () => {
    const targets = await fastLaneTargets(
      tenantWith({ google_api_key: "g" }),
      "tenant",
      () => Promise.reject(new Error("down")),
    );
    assertEquals(
      targets.map((t) => t.label),
      ["google/gemini-3-flash-preview"],
    );
  },
);

Deno.test(
  "an org with a daily chat limit gets no uncounted answer on AIOS's keys",
  async () => {
    const { context } = executorClient([
      { key_source: "aios", chats_per_day: 100 },
    ]);
    const targets = await fastLaneTargets(context.supabase, "tenant", () =>
      Promise.resolve([ROUTER]),
    );
    assertEquals(targets, [ROUTER]);
  },
);
