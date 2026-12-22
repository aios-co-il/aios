import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { generateClip } from "../src/jobs/clip.ts";
import type { RunPatch } from "./fakes.ts";
import {
  attachmentLink,
  clipRun,
  done,
  fakeDb,
  recordingProvider,
} from "./clip.test-fixture.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test("a provider job that failed is final, so a retry does not poll the dead job again", async () => {
  const db = fakeDb({ still: new Uint8Array([1]) });
  const { provider, seen } = recordingProvider({
    status: "failed",
    error: "Content policy violation",
  });
  await expect(
    generateClip({ db, run: clipRun("s1"), provider, log: () => {} }),
  ).rejects.toSatisfy(
    (error) =>
      error.final === true &&
      error.submitted === true &&
      /Content policy violation/.test(error.message),
  );
  expect(seen.polls).toBe(1);
});

test("a failed free-preview clip may be retried, since a retry renders a new one", async () => {
  const db = fakeDb({ still: new Uint8Array([1]) });
  const { provider } = recordingProvider(
    { status: "failed", error: "ffmpeg null: killed" },
    { name: "mock" },
  );
  await expect(
    generateClip({ db, run: clipRun("s1"), provider, log: () => {} }),
  ).rejects.toSatisfy(
    (error) => error.final !== true && /killed/.test(error.message),
  );
});

test("a still the user uploaded is read from its private bucket with the worker's key", async () => {
  const project = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = "https://p.supabase.co";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("a private upload is never fetched as a public link");
  };
  try {
    const db = fakeDb({
      still: new Uint8Array([1]),
      stillUrl: attachmentLink("t1/workshop/i1/campaigner.png"),
    });
    const { provider, seen } = recordingProvider(done);
    await generateClip({ db, run: clipRun("s1"), provider, log: () => {} });
    expect(db.calls.downloads).toStrictEqual([
      { bucket: "entity-attachments", path: "t1/workshop/i1/campaigner.png" },
    ]);
    expect([...(seen.submits[0].imageBytes ?? [])]).toStrictEqual([1]);

    // Another tenant's upload is refused before any provider call.
    const other = fakeDb({
      still: new Uint8Array([1]),
      stillUrl: attachmentLink("t2/workshop/i9/x.png"),
    });
    const refused = recordingProvider(done);
    await expect(
      generateClip({
        db: other,
        run: clipRun("s1"),
        provider: refused.provider,
        log: () => {},
      }),
    ).rejects.toThrow(/outside the tenant folder/);
    expect(refused.seen.submits.length).toBe(0);
  } finally {
    globalThis.fetch = realFetch;
    if (project === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = project;
    }
  }
});

test("the still copy an engine fetches carries the still's real type", async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const db = fakeDb({ still: jpeg });
  const { provider, seen } = recordingProvider(done, {
    needsPublicImage: true,
  });
  await generateClip({ db, run: clipRun("s1"), provider, log: () => {} });
  const [copy] = db.calls.uploads;
  expect(copy.path).toBe("t1/c1/i1/s1/still-source-run-s1.jpg");
  expect(copy.contentType).toBe("image/jpeg");
  expect(seen.submits[0].imageUrl).toMatch(/still-source-run-s1\.jpg$/);
});

/** A small WebP made with ffmpeg; empty when ffmpeg cannot write WebP. */
function stillWebp() {
  const result = spawnSync(
    "ffmpeg",
    [
      ...["-hide_banner", "-loglevel", "error", "-f", "lavfi"],
      ...["-i", "testsrc2=size=64x64", "-frames:v", "1"],
      ...["-c:v", "libwebp", "-f", "webp", "-"],
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return result.status === 0 ? new Uint8Array(result.stdout) : new Uint8Array();
}
const webp = hasFfmpeg ? stillWebp() : new Uint8Array();

test.skipIf(!webp.length)(
  "a WebP still is handed to the engine as a PNG",
  async () => {
    const db = fakeDb({ still: webp });
    const { provider } = recordingProvider(done, { needsPublicImage: true });
    await generateClip({ db, run: clipRun("s1"), provider, log: () => {} });
    const [copy] = db.calls.uploads;
    expect(copy.path).toBe("t1/c1/i1/s1/still-source-run-s1.png");
    expect(copy.contentType).toBe("image/png");
    expect([...(copy.bytes?.slice(0, 4) ?? [])]).toStrictEqual([
      0x89, 0x50, 0x4e, 0x47,
    ]);
  },
);

test("the paid submit and the save of its job id run inside the worker's submit guard", async () => {
  const db = fakeDb({ still: new Uint8Array([1]) });
  let inside = false;
  const seen: Array<[string, boolean]> = [];
  const update = db.update;
  db.update = async (table: string, query: string, patch: RunPatch) => {
    seen.push(["save", inside]);
    return update(table, query, patch);
  };
  const { provider } = recordingProvider(done, {
    submit: async () => (seen.push(["submit", inside]), { jobId: "job-1" }),
  });
  await generateClip({
    db,
    run: clipRun("s1"),
    provider,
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
