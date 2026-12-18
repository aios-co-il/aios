import { expect, test } from "vitest";
import { generateLipsync } from "../src/jobs/lipsync.ts";
import { runOf } from "./fakes.ts";
import type { LipsyncProvider } from "../src/providers/types.ts";
import type { RunPatch } from "./fakes.ts";
import {
  LINE,
  MP3,
  PNG,
  RUN,
  fakeDb,
  fakeProvider,
} from "./lipsync.test-fixture.ts";

test("a lip-sync run stores the provider job before polling and attaches a talking clip", async () => {
  const db = fakeDb();
  const { provider, seen } = fakeProvider();
  const order: Array<string> = [];
  const wrapped: LipsyncProvider = {
    ...provider,
    poll: async (id) => {
      order.push(
        db.calls.updates.length ? "poll-after-save" : "poll-before-save",
      );
      return provider.poll(id);
    },
  };
  const result = await generateLipsync({
    db,
    run: RUN,
    keys: { elevenLabsKey: "xi" },
    providerFor: () => wrapped,
    env: {},
    log: () => {},
  });
  expect(seen.submits.length).toBe(1);
  expect([...(seen.submits[0].audioBytes ?? [])]).toStrictEqual([...MP3]);
  expect([...(seen.submits[0].imageBytes ?? [])]).toStrictEqual([...PNG]);
  expect(order[0]).toBe("poll-after-save");
  expect(db.calls.updates[0].patch.provider_job_id).toStrictEqual("job-1");
  expect(db.calls.updates[0].patch.provider).toBe("elevenlabs");
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_kind).toBe("clip");
  expect(attach?.args.p_url).toBe("t1/c1/i1/s1/lipsync-v1.mp4");
  expect(attach?.args.p_meta?.lipsync).toBe(true);
  expect(attach?.args.p_meta?.provider).toBe("elevenlabs");
  expect(attach?.args.p_meta?.dialogue).toBe(LINE);
  expect(attach?.args.p_meta?.voice_asset_id).toBe("voice-1");
  expect(db.calls.uploads.at(-1)?.path).toBe("t1/c1/i1/s1/lipsync-v1.mp4");
  expect(result.provider).toBe("elevenlabs");
  expect(result.output.lipsync).toBe(true);
});

test("the lip-sync submit and the save of its job id run inside the worker's submit guard", async () => {
  const db = fakeDb();
  const { provider } = fakeProvider();
  let inside = false;
  const seen: Array<[string, boolean]> = [];
  const update = db.update;
  db.update = async (table: string, query: string, patch: RunPatch) => {
    seen.push(["save", inside]);
    return update(table, query, patch);
  };
  await generateLipsync({
    db,
    run: RUN,
    keys: { elevenLabsKey: "xi" },
    providerFor: () => ({
      ...provider,
      submit: async (input) => {
        seen.push(["submit", inside]);
        return provider.submit(input);
      },
    }),
    env: {},
    log: () => {},
    submitting: async (submit) => {
      inside = true;
      try {
        return await submit();
      } finally {
        inside = false;
      }
    },
  });
  expect(seen).toStrictEqual([
    ["submit", true],
    ["save", true],
  ]);
});

test("a retried lip-sync run with a provider job resumes it and does not pay again", async () => {
  const db = fakeDb();
  const { provider, seen } = fakeProvider("kling");
  await generateLipsync({
    db,
    run: runOf({
      ...RUN,
      provider: "kling",
      provider_job_id: "job-9",
      output: { lipsync_source: { kind: "clip", asset_id: "clip-1" } },
    }),
    keys: { elevenLabsKey: "xi" },
    providerFor: () => provider,
    env: {},
    log: () => {},
  });
  expect(seen.submits.length).toBe(0);
  expect(seen.polls).toBe(1);
  expect(db.calls.updates.length).toBe(0);
  const attach = db.calls.rpcs.find(
    (call) => call.name === "attach_video_scene_asset",
  );
  expect(attach?.args.p_meta?.provider_job_id).toBe("job-9");
  expect(attach?.args.p_meta?.source_kind).toBe("clip");
});

test("a voice path outside the run's tenant folder is refused before any provider call", async () => {
  const db = fakeDb({ voiceUrl: "t2/c1/i1/s1/voice.audio" });
  const { provider, seen } = fakeProvider();
  await expect(
    generateLipsync({
      db,
      run: RUN,
      keys: { elevenLabsKey: "xi" },
      providerFor: () => provider,
      env: {},
      log: () => {},
    }),
  ).rejects.toThrow(/outside the tenant folder/);
  expect(seen.submits.length).toBe(0);
});
