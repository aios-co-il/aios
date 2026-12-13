import { expect, test } from "vitest";
import { generateLipsync } from "../src/jobs/lipsync.ts";
import { NO_LIPSYNC_PROVIDER } from "../src/jobs/lipsync-submit.ts";
import { runOf } from "./fakes.ts";
import type { LipsyncProvider } from "../src/providers/types.ts";
import { PNG, RUN, fakeDb, fakeProvider } from "./lipsync.test-fixture.ts";

test("the user's own picture is read from its private bucket with the worker's key", async () => {
  const project = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = "https://p.supabase.co";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("a private upload is never fetched as a public link");
  };
  try {
    const db = fakeDb({
      stillUrl:
        "https://p.supabase.co/storage/v1/object/public/entity-attachments/t1/workshop/i1/designer.png",
    });
    const { provider, seen } = fakeProvider();
    await generateLipsync({
      db,
      run: RUN,
      keys: { elevenLabsKey: "xi" },
      providerFor: () => provider,
      env: {},
      log: () => {},
    });
    expect(db.calls.buckets).toContain(
      "entity-attachments:t1/workshop/i1/designer.png",
    );
    expect([...(seen.submits[0].imageBytes ?? [])]).toStrictEqual([...PNG]);
  } finally {
    globalThis.fetch = realFetch;
    if (project === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = project;
    }
  }
});

test("Kling lip-syncs the user's own video through a signed link of its private bucket", async () => {
  const project = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = "https://p.supabase.co";
  try {
    // workshop_edit_from_assets keeps the upload's address in the private entity-attachments bucket.
    const db = fakeDb({
      clipUrl:
        "https://p.supabase.co/storage/v1/object/public/entity-attachments/t1/workshop/i1/intro.mp4",
    });
    const kling = fakeProvider("kling");
    const provider: LipsyncProvider = {
      ...kling.provider,
      needs: "video",
      needsPublicMedia: true,
    };
    await generateLipsync({
      db,
      run: RUN,
      keys: {},
      providerFor: () => provider,
      env: { LIPSYNC_PROVIDER: "kling" },
      log: () => {},
    });
    expect(db.calls.signs).toContain(
      "entity-attachments:t1/workshop/i1/intro.mp4",
    );
    expect(kling.seen.submits[0].videoUrl).toBe(
      "https://p.supabase.co/sign/t1/workshop/i1/intro.mp4",
    );

    // Another tenant's upload is refused before any provider call.
    const other = fakeDb({
      clipUrl:
        "https://p.supabase.co/storage/v1/object/public/entity-attachments/t2/workshop/i9/x.mp4",
    });
    const refused = fakeProvider("kling");
    await expect(
      generateLipsync({
        db: other,
        run: RUN,
        keys: {},
        providerFor: () => ({ ...provider, submit: refused.provider.submit }),
        env: { LIPSYNC_PROVIDER: "kling" },
        log: () => {},
      }),
    ).rejects.toThrow(/outside the tenant folder/);
    expect(refused.seen.submits.length).toBe(0);
  } finally {
    if (project === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = project;
    }
  }
});

test("a scene from another tenant is not found", async () => {
  const db = fakeDb();
  const { provider } = fakeProvider();
  await expect(
    generateLipsync({
      db,
      run: runOf({ ...RUN, tenant_id: "t2" }),
      keys: { elevenLabsKey: "xi" },
      providerFor: () => provider,
      env: {},
      log: () => {},
    }),
  ).rejects.toThrow(/not in the run's tenant/);
});

test("without any lip-sync key the run fails with a clear, final message", async () => {
  const db = fakeDb();
  await expect(
    generateLipsync({ db, run: RUN, keys: {}, env: {}, log: () => {} }),
  ).rejects.toSatisfy(
    (error) => error.final === true && error.message === NO_LIPSYNC_PROVIDER,
  );
});

test("a voice of another line is not lip-synced", async () => {
  const db = fakeDb({ voiceText: "שורה אחרת" });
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
  ).rejects.toThrow(/own voice line is missing/);
  expect(seen.submits.length).toBe(0);
});
