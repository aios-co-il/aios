import { expect, test } from "vitest";
import { runClipWithFallback } from "../src/clip-fallback.ts";
import {
  afterSubmit,
  keys,
  paidPlan,
  recorder,
} from "./clip-fallback.test-fixture.ts";

test("a plan refusal before submit moves to Higgsfield and records what it replaced", async () => {
  const { calls, run } = recorder({ elevenlabs: paidPlan() });
  const result = await runClipWithFallback({ name: "elevenlabs", keys, run });
  expect(result).toStrictEqual({
    provider: "higgsfield",
    fallbackFrom: "elevenlabs",
  });
  expect(calls).toStrictEqual([
    ["elevenlabs", null],
    ["higgsfield", "elevenlabs"],
  ]);
});

test("a rejected Higgsfield key before submit ends on the free preview", async () => {
  const { calls, run } = recorder({
    elevenlabs: paidPlan(),
    higgsfield: new Error("Higgsfield 401 Invalid credentials"),
  });
  const result = await runClipWithFallback({ name: "elevenlabs", keys, run });
  expect(result.provider).toBe("mock");
  expect(result.fallbackFrom).toBe("elevenlabs");
  expect(calls.length).toBe(3);
});

test("after a provider accepted the job nothing switches engines", async () => {
  const late = afterSubmit("ElevenLabs 402 paid_plan_required while polling");
  const { calls, run } = recorder({ elevenlabs: late });
  await expect(
    runClipWithFallback({ name: "elevenlabs", keys, run }),
  ).rejects.toThrow(late);
  expect(calls).toStrictEqual([["elevenlabs", null]]);

  const higgsLate = afterSubmit("Higgsfield 401 while downloading");
  const second = recorder({ elevenlabs: paidPlan(), higgsfield: higgsLate });
  await expect(
    runClipWithFallback({ name: "elevenlabs", keys, run: second.run }),
  ).rejects.toThrow(higgsLate);
  expect(second.calls.some(([provider]) => provider === "mock")).toBe(false);
});

test("a retry resumes the job a fallback already saved instead of submitting again", async () => {
  const { calls, run } = recorder({});
  const result = await runClipWithFallback({
    name: "elevenlabs",
    keys,
    savedProvider: "higgsfield",
    savedJobId: "job-1",
    run,
  });
  expect(result).toStrictEqual({
    provider: "higgsfield",
    fallbackFrom: "elevenlabs",
  });
  expect(calls).toStrictEqual([["higgsfield", "elevenlabs"]]);
});

test("a full key in the secret field is enough to fall back to Higgsfield", async () => {
  const { calls, run } = recorder({ elevenlabs: paidPlan() });
  const result = await runClipWithFallback({
    name: "elevenlabs",
    keys: { higgsfieldKeyId: "", higgsfieldKeySecret: "id:secret" },
    run,
  });
  expect(result.provider).toBe("higgsfield");
  expect(calls[1]).toStrictEqual(["higgsfield", "elevenlabs"]);
});

test("a pinned engine that fails for another reason does not fall back", async () => {
  const error = new Error("Higgsfield 500 server error");
  const { calls, run } = recorder({ higgsfield: error });
  await expect(
    runClipWithFallback({ name: "higgsfield", keys, run }),
  ).rejects.toThrow(error);
  expect(calls.length).toBe(1);
});

test("an engine with no credits before submit moves the scene to the free preview", async () => {
  const { calls, run } = recorder({
    higgsfield: new Error(
      'higgsfield submit 403: {"detail":"not_enough_credits"}',
    ),
  });
  const result = await runClipWithFallback({ name: "higgsfield", keys, run });
  expect(result).toStrictEqual({
    provider: "mock",
    fallbackFrom: "higgsfield",
  });
  expect(calls).toStrictEqual([
    ["higgsfield", null],
    ["mock", "higgsfield"],
  ]);
});

test("no credits after the job was accepted never switches engines", async () => {
  const error = afterSubmit("higgsfield poll 402 not_enough_credits");
  const { calls, run } = recorder({ higgsfield: error });
  await expect(
    runClipWithFallback({ name: "higgsfield", keys, run }),
  ).rejects.toThrow(error);
  expect(calls.length).toBe(1);
});
