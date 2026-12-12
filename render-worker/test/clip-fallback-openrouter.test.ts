import { expect, test } from "vitest";
import { runClipWithFallback } from "../src/clip-fallback.ts";
import {
  afterSubmit,
  keys,
  paidPlan,
  recorder,
} from "./clip-fallback.test-fixture.ts";

const withOpenRouter = { ...keys, openRouterKey: "sk-or-1" };
function noCredits() {
  return new Error('higgsfield submit 403: {"detail":"not_enough_credits"}');
}

test("a refused engine moves to OpenRouter before the free preview when the tenant has a key", async () => {
  const { calls, run } = recorder({ higgsfield: noCredits() });
  const result = await runClipWithFallback({
    name: "higgsfield",
    keys: withOpenRouter,
    run,
  });
  expect(result).toStrictEqual({
    provider: "openrouter",
    fallbackFrom: "higgsfield",
  });
  expect(calls).toStrictEqual([
    ["higgsfield", null],
    ["openrouter", "higgsfield"],
  ]);
});

test("OpenRouter refusing too ends on the free preview, still recording the chosen engine", async () => {
  const { calls, run } = recorder({
    kling: new Error("kling submit 402 insufficient balance"),
    openrouter: new Error("openrouter submit 402: insufficient credits"),
  });
  const result = await runClipWithFallback({
    name: "kling",
    keys: withOpenRouter,
    run,
  });
  expect(result).toStrictEqual({ provider: "mock", fallbackFrom: "kling" });
  expect(calls).toStrictEqual([
    ["kling", null],
    ["openrouter", "kling"],
    ["mock", "kling"],
  ]);
});

test("a chosen OpenRouter that refuses goes straight to the free preview", async () => {
  const { calls, run } = recorder({
    openrouter: new Error("openrouter submit 401: invalid key"),
  });
  const result = await runClipWithFallback({
    name: "openrouter",
    keys: withOpenRouter,
    run,
  });
  expect(result).toStrictEqual({
    provider: "mock",
    fallbackFrom: "openrouter",
  });
  expect(calls).toStrictEqual([
    ["openrouter", null],
    ["mock", "openrouter"],
  ]);
});

test("the OpenRouter key is looked up only when the fallback needs it", async () => {
  let lookups = 0;
  async function resolveOpenRouterKey() {
    lookups += 1;
    return "sk-or-vault";
  }
  const ok = recorder({});
  await runClipWithFallback({
    name: "higgsfield",
    keys,
    resolveOpenRouterKey,
    run: ok.run,
  });
  expect(lookups).toBe(0);

  const refused = recorder({ higgsfield: noCredits() });
  const result = await runClipWithFallback({
    name: "higgsfield",
    keys,
    resolveOpenRouterKey,
    run: refused.run,
  });
  expect(lookups).toBe(1);
  expect(result.provider).toBe("openrouter");

  const broken = recorder({ higgsfield: noCredits() });
  const fallback = await runClipWithFallback({
    name: "higgsfield",
    keys,
    resolveOpenRouterKey: async () => {
      throw new Error("vault down");
    },
    run: broken.run,
  });
  expect(fallback.provider).toBe("mock");
});

test("without an OpenRouter key a refused engine skips it", async () => {
  const { calls, run } = recorder({ higgsfield: noCredits() });
  await runClipWithFallback({ name: "higgsfield", keys, run });
  expect(calls.some(([provider]) => provider === "openrouter")).toBe(false);
});

test("an OpenRouter job that was accepted and then failed never falls to the free preview", async () => {
  const late = afterSubmit("openrouter poll 402 insufficient credits");
  const { calls, run } = recorder({
    higgsfield: noCredits(),
    openrouter: late,
  });
  await expect(
    runClipWithFallback({ name: "higgsfield", keys: withOpenRouter, run }),
  ).rejects.toThrow(late);
  expect(calls.some(([provider]) => provider === "mock")).toBe(false);
});

test("an ElevenLabs plan refusal tries Higgsfield, then OpenRouter, then the free preview", async () => {
  const { calls, run } = recorder({
    elevenlabs: paidPlan(),
    higgsfield: noCredits(),
  });
  const result = await runClipWithFallback({
    name: "elevenlabs",
    keys: withOpenRouter,
    run,
  });
  expect(result).toStrictEqual({
    provider: "openrouter",
    fallbackFrom: "elevenlabs",
  });
  expect(calls).toStrictEqual([
    ["elevenlabs", null],
    ["higgsfield", "elevenlabs"],
    ["openrouter", "elevenlabs"],
  ]);
});

test("a retry resumes a saved OpenRouter fallback job instead of submitting again", async () => {
  const { calls, run } = recorder({});
  await runClipWithFallback({
    name: "higgsfield",
    keys: withOpenRouter,
    savedProvider: "openrouter",
    savedJobId: "or-job-1",
    run,
  });
  expect(calls).toStrictEqual([["openrouter", "higgsfield"]]);
});

test("an ElevenLabs key refused at submit moves to OpenRouter, not Higgsfield", async () => {
  const { calls, run } = recorder({
    elevenlabs: new Error(
      'elevenlabs submit 401: {"detail":{"status":"missing_permissions"}}',
    ),
  });
  const result = await runClipWithFallback({
    name: "elevenlabs",
    keys: withOpenRouter,
    run,
  });
  expect(result).toStrictEqual({
    provider: "openrouter",
    fallbackFrom: "elevenlabs",
  });
  expect(calls).toStrictEqual([
    ["elevenlabs", null],
    ["openrouter", "elevenlabs"],
  ]);

  const broken = new Error("elevenlabs submit 500: server error");
  const other = recorder({ elevenlabs: broken });
  await expect(
    runClipWithFallback({
      name: "elevenlabs",
      keys: withOpenRouter,
      run: other.run,
    }),
  ).rejects.toThrow(broken);
  expect(other.calls.length).toBe(1);
});

test("a replacement that costs more than the approved engine is skipped", async () => {
  const { calls, run } = recorder({ elevenlabs: paidPlan() });
  const result = await runClipWithFallback({
    name: "elevenlabs",
    keys,
    run,
    affordable: (provider) => provider !== "higgsfield",
  });
  expect(result.provider).toBe("mock");
  expect(calls).toStrictEqual([
    ["elevenlabs", null],
    ["mock", "elevenlabs"],
  ]);
});

test("an engine with no model left to serve ends on the free preview instead of retrying", async () => {
  const gone = Object.assign(
    new Error(
      'openrouter submit 404: {"message":"No endpoints found for kwaivgi/kling-v3.0-std."}',
    ),
    { submitted: false, modelUnavailable: true },
  );
  const { calls, run } = recorder({ openrouter: gone });
  const result = await runClipWithFallback({
    name: "openrouter",
    keys: { openRouterKey: "sk-or" },
    run,
  });
  expect(result).toStrictEqual({
    provider: "mock",
    fallbackFrom: "openrouter",
  });
  expect(calls).toStrictEqual([
    ["openrouter", null],
    ["mock", "openrouter"],
  ]);
});
