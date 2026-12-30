import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { withinChatLimit } from "./chat-limit.ts";
import type { LLMTarget } from "./contracts.ts";

function target(label: string, aiosKey: boolean): LLMTarget {
  return { provider: "openai", url: "u", key: "k", model: "m", label, aiosKey };
}

Deno.test("a turn on AIOS's keys is counted for its org", async () => {
  const { context, calls } = executorClient([true]);
  const chain = [target("aios", true)];
  assertEquals(await withinChatLimit(context.supabase, "t1", chain), true);
  assertEquals(chain.length, 1);
  assertEquals(
    calls.map((call) => call.body),
    [{ p_tenant_id: "t1", p_use: "chat" }],
  );
});

Deno.test("past the limit only the org's own models are left", async () => {
  const { context } = executorClient([false]);
  const chain = [target("aios", true), target("own", false)];
  assertEquals(await withinChatLimit(context.supabase, "t1", chain), false);
  assertEquals(
    chain.map(({ label }) => label),
    ["own"],
  );
});

Deno.test("an org's own keys are not counted", async () => {
  const { context, calls } = executorClient([]);
  const chain = [target("own", false)];
  assertEquals(await withinChatLimit(context.supabase, "t1", chain), true);
  assertEquals(calls, []);
});
