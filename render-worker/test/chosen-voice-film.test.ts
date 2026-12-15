import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadFilmSources } from "../src/jobs/film-sources.ts";
import { kenBurnsClip } from "../src/providers/mock.ts";
import { runOf } from "./fakes.ts";
import type { AssetRow, RowMeta } from "../src/jobs/types.ts";
import { LINE, ownPicture } from "./chosen-voice.test-fixture.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

function stripedStill() {
  const colors = ["red", "lime", "blue", "yellow", "white"];
  const result = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      ...colors.flatMap((color) => [
        "-f",
        "lavfi",
        "-i",
        `color=c=${color}:s=80x300`,
      ]),
      "-filter_complex",
      `${colors.map((_, index) => `[${index}:v]`).join("")}hstack=inputs=${colors.length}`,
      "-frames:v",
      "1",
      "-f",
      "image2pipe",
      "-c:v",
      "png",
      "-",
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return new Uint8Array(result.stdout);
}

/** The RGB of one pixel of a clip's first frame. */
function pixel(file: string, width: number, x: number, y: number) {
  const frame = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      file,
      "-frames:v",
      "1",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-",
    ],
    { maxBuffer: 20 * 1024 * 1024 },
  ).stdout;
  const at = (y * width + x) * 3;
  return [frame[at], frame[at + 1], frame[at + 2]];
}

test.skipIf(!hasFfmpeg)(
  "a landscape picture in a Reels film is cropped to fill 9:16, never stretched",
  async () => {
    const bytes = await kenBurnsClip(stripedStill(), {
      durationS: 1,
      aspect: "9:16",
      fps: 10,
    });
    const dir = await mkdtemp(join(tmpdir(), "cover-"));
    try {
      const file = join(dir, "clip.mp4");
      await writeFile(file, bytes);
      const size = spawnSync("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height",
        "-of",
        "csv=p=0",
        file,
      ]).stdout.toString();
      expect(size.trim()).toBe("720,1280");
      // Cover keeps the middle of the picture: the frame's edges fall in the green and yellow
      // stripes. A stretched picture would show red and white at its edges.
      const [lr, lg, lb] = pixel(file, 720, 8, 640);
      const [rr, rg, rb] = pixel(file, 720, 711, 640);
      expect(lg > 150 && lr < 100 && lb < 100).toBe(true);
      expect(rr > 150 && rg > 150 && rb < 100).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);

test("the film plays the skin's move after her lip-synced line, captioned on the voice's timings", async () => {
  const words = { words: [{ text: "אני", start: 0, end: 0.3 }] };
  const assets: Array<AssetRow & { meta: RowMeta }> = [
    {
      id: "lipsync-1",
      type: "video_clip",
      url: "t1/c1/i1/s1/lipsync-v1.mp4",
      meta: {
        lipsync: true,
        dialogue: LINE,
        provider: "elevenlabs",
        source_kind: "still",
        voice_asset_id: "voice-1",
        motion_clip_asset_id: "clip-1",
      },
    },
    {
      id: "still-1",
      type: "video_still",
      url: "t1/c1/i1/s1/still.png",
      meta: {},
    },
    {
      id: "voice-1",
      type: "voiceover",
      url: "t1/c1/i1/s1/voice-r0.audio",
      meta: { text: LINE, alignment: words },
    },
    {
      id: "clip-1",
      type: "video_clip",
      url: "t1/c1/i1/s1/clip-v1.mp4",
      meta: {},
    },
  ];
  const scene = {
    id: "s1",
    position: 1,
    overlay_text: "",
    voiceover_text: "",
    duration_s: 5,
    clip_asset_id: "lipsync-1",
    voice_asset_id: "voice-1",
    still_asset_id: "still-1",
    meta: ownPicture,
  };
  const db = {
    select: async (table: string, query: string) => {
      if (!query.includes("tenant_id=eq.t1")) {
        return [];
      }
      if (table === "marketing_video_scenes") {
        return [scene];
      }
      if (table === "marketing_assets") {
        const ids = /id=in\.\(([^)]*)\)/.exec(query)?.[1] ?? "";
        return assets.filter((asset) => ids.includes(asset.id));
      }
      return [];
    },
  };
  const { scenes } = await loadFilmSources(
    db,
    runOf({ id: "r1", tenant_id: "t1", item_id: "i1" }),
  );
  expect(scenes[0].clipPath).toBe("t1/c1/i1/s1/lipsync-v1.mp4");
  expect(scenes[0].lipsync).toBe(true);
  expect(scenes[0].voicePath).toBe(null);
  expect(scenes[0].moveClipPath).toBe("t1/c1/i1/s1/clip-v1.mp4");
  expect(scenes[0].spokenAlignment).toStrictEqual(words);
  // A clip that speaks in its engine's own voice has no voice file behind its lips.
  assets[0].meta = { lipsync: true, dialogue: LINE, provider: "openrouter" };
  const own = await loadFilmSources(
    db,
    runOf({ id: "r1", tenant_id: "t1", item_id: "i1" }),
  );
  expect(own.scenes[0].spokenAlignment).toBe(null);
  expect(own.scenes[0].moveClipPath).toBe(null);
});
