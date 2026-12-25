import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { fastLaneTarget } from "./target.ts";

const ROUTER = {
  url: "https://openrouter.ai/api/v1/chat/completions",
  key: "k",
  model: "openrouter/auto",
  label: "openrouter/auto",
};

// No database call is expected when the OpenRouter brain answers first.
const NO_DB = {} as unknown as DbClient;

Deno.test(
  "the fast lane runs on the org's OpenRouter brain when it has one",
  async () => {
    assertEquals(
      await fastLaneTarget(NO_DB, "tenant", () => Promise.resolve([ROUTER])),
      ROUTER,
    );
  },
);
