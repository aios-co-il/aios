import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { assembleFilm } from "../src/compose/assemble.ts";
import { buildTimeline } from "../src/compose/timeline.ts";
import { cutSoundPlan } from "../src/compose/transition-sounds.ts";
import {
  bandDb,
  colorClip,
  hasFfmpeg,
  loudness,
  media,
} from "./sound-render.test-fixture.ts";

test.skipIf(!hasFfmpeg)(
  "a sample film renders with a whoosh at the cut and an impact on the title",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "sfx-"));
    try {
      function clip(name: string, color: string) {
        return colorClip(join(dir, `${name}.mp4`), color);
      }
      const whoosh = join(dir, "whoosh.wav");
      const impact = join(dir, "impact.wav");
      media(["-f", "lavfi", "-i", "anoisesrc=d=0.6:c=pink:a=0.6", whoosh]);
      media([
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=60:duration=0.8",
        "-af",
        "volume=0.9",
        impact,
      ]);
      const scenes = [
        { id: "a", position: 1, clipPath: clip("a", "red"), durationS: 2 },
        { id: "b", position: 2, clipPath: clip("b", "blue"), durationS: 2 },
      ];
      const output = join(dir, "film.mp4");
      await assembleFilm(
        buildTimeline(scenes, {
          effects: { whooshPath: whoosh, impactPath: impact },
        }),
        output,
      );
      const silent = join(dir, "silent.mp4");
      await assembleFilm(buildTimeline(scenes, {}), silent);
      // The whoosh starts 0.4 s before the cut at 2 s; the impact opens the film.
      expect(loudness(output, 1.65, 0.3)).toBeGreaterThan(-40);
      expect(loudness(output, 0, 0.5)).toBeGreaterThan(-40);
      expect(loudness(output, 3.0, 0.8)).toBeLessThan(-60);
      expect(loudness(silent, 1.65, 0.3)).toBeLessThan(-60);
      // Under a narration the effects dip with the voice (the effects envelope), not removed.
      const voice = join(dir, "voice.wav");
      media([
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=300:duration=4",
        "-af",
        "volume=0.5",
        voice,
      ]);
      const narrated = join(dir, "narrated.mp4");
      await assembleFilm(
        buildTimeline(scenes, {
          narrationPath: voice,
          effects: { whooshPath: whoosh, impactPath: impact },
        }),
        narrated,
      );
      const voiceOnly = join(dir, "voice-only.mp4");
      await assembleFilm(
        buildTimeline(scenes, { narrationPath: voice }),
        voiceOnly,
      );
      const lift =
        loudness(narrated, 1.65, 0.3) - loudness(voiceOnly, 1.65, 0.3);
      expect(lift).toBeGreaterThan(0);
      expect(lift).toBeLessThan(
        loudness(output, 1.65, 0.3) - loudness(silent, 1.65, 0.3),
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
  60_000,
);

test.skipIf(!hasFfmpeg)(
  "the ffmpeg edit plays a different transition sound at each cut, in the film's order",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "sfx-cuts-"));
    try {
      // Three sounds told apart by their pitch, six scenes of 1.5 s: five cuts, the last two
      // a second round, its sounds shifted down three semitones.
      const tones = [500, 1100, 2400];
      const sounds = tones.map((hz) => {
        const file = join(dir, `t${hz}.wav`);
        media([
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=${hz}:duration=0.6`,
          "-af",
          "volume=2",
          file,
        ]);
        return file;
      });
      function clip(name: string, color: string) {
        return colorClip(join(dir, `${name}.mp4`), color);
      }
      const colors = ["red", "blue", "green", "white", "yellow", "black"];
      const scenes = colors.map((color, index) => ({
        id: color,
        position: index + 1,
        clipPath: clip(color, color),
        durationS: 1.5,
      }));
      const seed = "film-7";
      const output = join(dir, "film.mp4");
      await assembleFilm(
        buildTimeline(scenes, {
          effects: { transitionPaths: sounds, seed },
        }),
        output,
      );
      const plan = cutSoundPlan(3, 5, seed);
      expect(new Set(plan.slice(0, 3).map((cut) => cut.sound)).size).toBe(3);
      expect(plan.slice(3).map((cut) => cut.pitch)).toStrictEqual([-3, -3]);
      // Every sound as made and shifted: each cut's own is the loudest of them.
      const heard = tones.flatMap((hz) => [hz, hz * 2 ** (-3 / 12)]);
      for (const [cut, { sound, pitch }] of plan.entries()) {
        // The sound starts 0.4 s before its cut (1.5 s, 3 s, ...).
        const at = 1.5 * (cut + 1) - 0.3;
        const levels = heard.map((hz) => bandDb(output, at, 0.4, hz));
        const loudest = heard[levels.indexOf(Math.max(...levels))];
        expect(loudest).toBe(tones[sound] * 2 ** (pitch / 12));
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
  60_000,
);
