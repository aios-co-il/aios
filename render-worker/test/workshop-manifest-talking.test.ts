import { expect, test } from "vitest";
import { buildWorkshopManifest } from "../src/compose/workshop-manifest.ts";
import { defined, timelineOf } from "./fakes.ts";
import { alignment, scene } from "./workshop-manifest.test-fixture.ts";

test("a talking clip's line is captioned across its speech", () => {
  const { manifest } = buildWorkshopManifest(
    timelineOf({
      scenes: [
        scene("t", {
          clipProvider: "openrouter",
          stillPath: null,
          lipsync: true,
          clipDurationS: 4,
          spokenText: "מחכה לכם לקפה של בוקר",
        }),
      ],
    }),
  );
  const words = manifest.captions.flatMap((chunk) => chunk.words);
  expect(words.map((w) => w.text)).toStrictEqual([
    "מחכה",
    "לכם",
    "לקפה",
    "של",
    "בוקר",
  ]);
  expect(words[0].startFrame > 0).toBeTruthy();
  const last = words[words.length - 1];
  expect(last.endFrame <= manifest.scenes[0].frameCount).toBeTruthy();
  for (let i = 1; i < words.length; i++) {
    expect(words[i].startFrame >= words[i - 1].endFrame).toBeTruthy();
  }
});

test("a talking clip shorter than its scene is captioned only while it speaks", () => {
  const { manifest } = buildWorkshopManifest(
    timelineOf({
      scenes: [
        scene("t", {
          clipProvider: "openrouter",
          stillPath: null,
          lipsync: true,
          clipDurationS: 4,
          durationS: 8,
          spokenText: "בואו לבקר אותנו",
        }),
      ],
    }),
  );
  const words = manifest.captions.flatMap((chunk) => chunk.words);
  expect(
    defined(words.at(-1), "word").endFrame <= 4 * manifest.fps,
  ).toBeTruthy();
});

test("an ending without a closing card leaves the end card out", () => {
  const { manifest } = buildWorkshopManifest(
    timelineOf({
      scenes: [scene("a")],
      brand: { logoPath: "/tmp/logo.png", ctaText: "בואו", endCard: false },
    }),
  );
  expect(manifest.endCard).toBe(null);
});

test("a line lip-synced on the still is followed by the skin's own move", () => {
  const talking = {
    clipProvider: "elevenlabs",
    stillPath: null,
    lipsync: true,
    clipDurationS: 3,
    spokenText: "אני הקמפיינרית",
    moveClipPath: "/tmp/move.mp4",
    moveClipDurationS: 5,
  };
  const { manifest, files } = buildWorkshopManifest(
    timelineOf({
      scenes: [
        // Planned as long as its line: the move adds MOVE_MIN_FRAMES (1.2 s).
        scene("a", { ...talking, durationS: 3 }),
        // Planned longer than its line: the move fills the rest, up to the animated clip's length.
        scene("b", { ...talking, durationS: 5 }),
        // No animated clip kept (a clip that talked by itself): no move.
        scene("c", { ...talking, moveClipPath: null, durationS: 3 }),
      ],
    }),
  );
  const [a, b, c] = manifest.scenes;
  expect(a.moveClip).toBe("move-0.mp4");
  expect(a.moveFrom).toBe(90);
  expect(a.moveFrames).toBe(150);
  expect(a.frameCount).toBe(90 + 36);
  expect(b.moveClip).toBe("move-1.mp4");
  expect(b.frameCount).toBe(150);
  expect(c.moveClip).toBeUndefined();
  expect(c.frameCount).toBe(90);
  expect(files).toContainEqual({ from: "/tmp/move.mp4", to: "move-0.mp4" });
  // The talking clip keeps the camera still and its own voice; the move is muted in the film.
  expect(a.move).toBe("static");
  expect(a.clipVolume).toBe(1);
  // Captions stay over the line, not over the move.
  const words = manifest.captions
    .flatMap((chunk) => chunk.words)
    .filter((word) => word.startFrame < a.frameCount);
  expect(
    defined(words.at(-1), "word").endFrame <= defined(a.moveFrom, "move"),
  ).toBeTruthy();
});

test("a lip-synced line is captioned on its own voice's word timings", () => {
  const { manifest } = buildWorkshopManifest(
    timelineOf({
      scenes: [
        scene("a", { durationS: 2 }),
        scene("t", {
          clipProvider: "elevenlabs",
          stillPath: null,
          lipsync: true,
          clipDurationS: 2,
          durationS: 2,
          spokenText: "שלום עולם",
          spokenAlignment: alignment,
        }),
      ],
    }),
  );
  const t = manifest.scenes[1];
  // The talking clip starts with the scene's transition, and so does its speech.
  const clipStart = t.startFrame - t.transitionFrames;
  const words = manifest.captions
    .flatMap((chunk) => chunk.words)
    .filter((word) => word.startFrame >= clipStart);
  expect(words.map((word) => word.text)).toStrictEqual(["שלום", "עולם"]);
  expect(words[0].startFrame).toBe(clipStart);
  expect(words[1].startFrame).toBe(clipStart + 15);
  expect(words[1].endFrame).toBe(clipStart + 30);
});

test("a finished design is shown whole in the frame, any other picture fills it", () => {
  const designed = buildWorkshopManifest(
    timelineOf({
      aspect: "9:16",
      keepDesign: true,
      scenes: [
        scene("poster"),
        scene("filmed", { clipProvider: "openrouter" }),
      ],
    }),
  );
  // A 4:5 poster in a 9:16 film keeps its sides (Staging, 2 Nov: its headline was cut).
  expect(designed.manifest.scenes[0].fit).toBe("contain");
  // A real video clip is never boxed in.
  expect(designed.manifest.scenes[1].fit).toBeUndefined();
  const plain = buildWorkshopManifest(
    timelineOf({
      aspect: "9:16",
      scenes: [scene("photo")],
    }),
  );
  expect(plain.manifest.scenes[0].fit).toBeUndefined();
});

test("a scene's own text style and size win over the film's", () => {
  const { manifest } = buildWorkshopManifest(
    timelineOf({
      aspect: "9:16",
      titleStyle: "pop",
      titleSize: "large",
      scenes: [
        scene("own", { titleStyle: "typewriter", titleSize: "huge" }),
        scene("film"),
      ],
    }),
  );
  expect(manifest.scenes[0]).toMatchObject({
    titleStyle: "typewriter",
    titleSize: "huge",
  });
  expect(manifest.scenes[1]).toMatchObject({
    titleStyle: "pop",
    titleSize: "large",
  });
  const plain = buildWorkshopManifest(
    timelineOf({ aspect: "9:16", scenes: [scene("x")] }),
  );
  expect(plain.manifest.scenes[0].titleStyle).toBeUndefined();
});
