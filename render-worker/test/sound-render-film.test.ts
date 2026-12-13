import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { SOUND_EFFECT_NAMES } from "../src/jobs/sound-effects-catalog.ts";
import {
  OVER_QUOTE,
  filmSoundEffects,
  soundEffectsCostUsd,
} from "../src/jobs/sound-effects.ts";
import { renderFilm } from "../src/jobs/render.ts";
import { defined } from "./fakes.ts";
import {
  ITEM,
  TENANT,
  colorClip,
  hasFfmpeg,
  loudness,
  media,
  run,
} from "./sound-render.test-fixture.ts";
import { renderDb } from "./sound-render-db.test-fixture.ts";

test.skipIf(!hasFfmpeg)(
  "a trailer brief renders the film with its effects, and without a key renders it without",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "sfx-render-"));
    const remotion = process.env.REMOTION_DISABLE;
    process.env.REMOTION_DISABLE = "1";
    try {
      colorClip(join(dir, "c1.mp4"), "red");
      colorClip(join(dir, "c2.mp4"), "blue");
      media([
        "-f",
        "lavfi",
        "-i",
        "anoisesrc=d=0.6:c=pink:a=0.6",
        join(dir, "fx.wav"),
      ]);
      const fx = new Uint8Array(await readFile(join(dir, "fx.wav")));
      // The production's own render (advance_video_production recorded its run id).
      const production = {
        status: "running",
        render_run_id: "run-1",
        estimate: { sound_effects: { usd: 0.09 } },
      };
      const db = renderDb(dir, { video: { sound_design: true, production } });
      const done = await renderFilm({
        db,
        run: run(),
        resolveElevenLabsKey: async () => "xi-key",
        makeEffects: (input) =>
          filmSoundEffects({ ...input, generate: async () => fx }),
        log: () => {},
      });
      expect(done.output.sound_effects_error).toBe(null);
      expect(
        Object.keys(defined(done.output.sound_effects, "effects")),
      ).toStrictEqual(SOUND_EFFECT_NAMES);
      expect(done.costUsd).toBe(soundEffectsCostUsd(SOUND_EFFECT_NAMES));
      const film = join(dir, "film.mp4");
      await writeFile(film, defined(db.stored.get(done.output.path), "film"));
      expect(loudness(film, 1.65, 0.3)).toBeGreaterThan(-40);

      const keyless = renderDb(dir, {
        video: { sound_design: true, production },
      });
      const plain = await renderFilm({
        db: keyless,
        run: run(),
        log: () => {},
      });
      expect(plain.output.sound_effects_error).toMatch(/אין מפתח ElevenLabs/);
      expect(plain.costUsd).toBe(0);
      expect(keyless.stored.has(plain.output.path)).toBe(true);

      // A render outside the production (the studio button, video_director) stays free: with
      // no stored effects it renders without them and never calls ElevenLabs.
      let generated = 0;
      const free = await renderFilm({
        db: renderDb(dir, {
          video: {
            sound_design: true,
            production: { status: "done", render_run_id: "run-1" },
          },
        }),
        run: run(),
        resolveElevenLabsKey: async () => "xi-key",
        makeEffects: (input) =>
          filmSoundEffects({
            ...input,
            generate: async () => {
              generated += 1;
              return fx;
            },
          }),
        log: () => {},
      });
      expect(generated).toBe(0);
      expect(free.costUsd).toBe(0);
      expect(free.output.sound_effects_error).toMatch(/רק בהפקה/);
      const other = await renderFilm({
        db: renderDb(dir, {
          video: {
            sound_design: true,
            production: { ...production, render_run_id: "run-0" },
          },
        }),
        run: run(),
        resolveElevenLabsKey: async () => "xi-key",
        makeEffects: (input) =>
          filmSoundEffects({
            ...input,
            generate: async () => {
              generated += 1;
              return fx;
            },
          }),
        log: () => {},
      });
      expect(generated).toBe(0);
      expect(other.costUsd).toBe(0);
      // A production whose quote did not price the effects (the studio's plan) does not pay.
      const unquoted = await renderFilm({
        db: renderDb(dir, {
          video: {
            sound_design: true,
            production: { ...production, estimate: { clips: { usd: 1 } } },
          },
        }),
        run: run(),
        resolveElevenLabsKey: async () => "xi-key",
        makeEffects: (input) =>
          filmSoundEffects({
            ...input,
            generate: async () => {
              generated += 1;
              return fx;
            },
          }),
        log: () => {},
      });
      expect(generated).toBe(0);
      expect(unquoted.costUsd).toBe(0);

      // A production quoted before the set ($0.05) for a film with version 1's effects makes
      // only what the quote covers, and its report says the set is incomplete although the
      // old impact stands in.
      await writeFile(join(dir, "impact-v1.wav"), fx);
      const older = await renderFilm({
        db: renderDb(
          dir,
          {
            video: {
              sound_design: true,
              production: {
                ...production,
                estimate: { sound_effects: { usd: 0.05 } },
              },
            },
          },
          [
            {
              url: `${TENANT}/general/${ITEM}/sound-effects/impact-v1.wav`,
              meta: { effect: "impact", version: 1 },
            },
          ],
        ),
        run: run(),
        resolveElevenLabsKey: async () => "xi-key",
        makeEffects: (input) =>
          filmSoundEffects({
            ...input,
            generate: async () => {
              generated += 1;
              return fx;
            },
          }),
        log: () => {},
      });
      expect(generated).toBe(4);
      expect(older.costUsd).toBeLessThanOrEqual(0.05);
      expect(older.output.sound_effects?.impact).toMatch(/impact-v1\.wav$/);
      expect(older.output.sound_effects_error).toBe(OVER_QUOTE);

      let asked = 0;
      const quiet = await renderFilm({
        db: renderDb(dir, { video: {} }),
        run: run(),
        makeEffects: async () => {
          asked += 1;
          return { paths: {}, costUsd: 0, error: null };
        },
        log: () => {},
      });
      expect(asked).toBe(0);
      expect("sound_effects_error" in quiet.output).toBe(false);
    } finally {
      if (remotion === undefined) {
        delete process.env.REMOTION_DISABLE;
      } else {
        process.env.REMOTION_DISABLE = remotion;
      }
      await rm(dir, { recursive: true, force: true });
    }
  },
  60_000,
);
