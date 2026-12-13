// Seeded render-job manifests for the characterization: mostly valid Workshop films, with
// every field sometimes missing, out of range or of the wrong kind.
import { extrasOf } from "./manifest-extras.test-fixture.mjs";

export const MEDIA = ["s0.png", "s1.png", "c0.mp4", "c1.mp4", "v0.wav"];
export const MEDIA_MORE = ["m.wav", "n.wav", "fx.wav", "logo.png"];

export function rngOf(seed) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 16;
  }
  function pick(list) {
    return list[next() % list.length];
  }
  function chance(n) {
    return next() % n === 0;
  }
  // Mostly one of good, now and then one of bad.
  function mostly(good, bad, n = 20) {
    return chance(n) ? pick(bad) : pick(good);
  }
  return { next, pick, chance, mostly };
}

function sceneOf(r, index, v3) {
  const media = r.mostly(["still", "clip"], ["both", "none"]);
  function name(kind) {
    return r.mostly([kind], ["missing.png", "../up.png", "", 7], 40);
  }
  const scene = {
    id: r.mostly([`scene-${index}`], ["", 3], 60),
    order: r.pick([index, index, index, 10 - index]),
    frameCount: r.mostly([30, 45, 60], [0, 1.5, -3], 60),
    move: r.mostly(
      ["push", "drift-left", "rise", "pull", "static"],
      ["spin"],
      40,
    ),
    caption: r.pick([undefined, "שלום עולם", "x".repeat(200), 42]),
    titleStyle: r.pick([undefined, "pop", "typewriter", "wobble"]),
    titleSize: r.pick([undefined, "small", "huge", "giant"]),
    titleEmphasis: r.pick([undefined, "none", "marker", "glow"]),
    overlay: r.pick([undefined, "bubbles", "lower-third", "none"]),
    fit: r.pick([undefined, "contain", "cover"]),
    title: r.pick([undefined, "כותרת"]),
    overlayText: r.pick([undefined, "טקסט", "o".repeat(600)]),
  };
  if (media === "still" || media === "both") {
    scene.still = name(`s${index % 2}.png`);
  }
  if (media === "clip" || media === "both") {
    scene.clip = name(`c${index % 2}.mp4`);
  }
  if (!v3) {
    return scene;
  }
  Object.assign(scene, {
    voice: r.mostly([undefined, "v0.wav"], ["missing.wav"], 40),
    kicker: r.pick([undefined, "", "קיקר", "k".repeat(40)]),
    transition: r.mostly(
      [undefined, "crossfade", "whip", "glitch"],
      ["melt"],
      40,
    ),
    transitionFrames: r.mostly([undefined, 0, 8, 12], [500, 2.5], 40),
    lipsync: r.pick([undefined, true, false, "yes"]),
    clipVolume: r.pick([undefined, 0, 0.4, 1, 2, -1, "1"]),
    clipFrames: r.pick([undefined, 20, 0, 3.5]),
  });
  if (r.chance(4)) {
    if (!r.chance(8)) {
      Object.assign(scene, { clip: "c0.mp4", still: undefined, lipsync: true });
    }
    Object.assign(scene, {
      moveClip: r.mostly(["c1.mp4"], ["missing.mp4"]),
      moveFrom: r.mostly([0, 10, 20], [100, -1]),
      moveFrames: r.mostly([20, 40], [0, 1.5]),
    });
  }
  return scene;
}

function timed(r, scenes) {
  const sorted = [...scenes].sort((a, b) => a.order - b.order);
  let cursor = 0;
  for (const scene of sorted) {
    scene.startFrame = r.chance(80) ? cursor + 1 : cursor;
    cursor += Number(scene.frameCount) || 0;
  }
  return cursor;
}

export function manifestOf(seed) {
  const r = rngOf(seed);
  const schemaVersion = r.mostly([1, 2, 3, 3, 3, 3, 3], [4, "3"], 40);
  const v3 = schemaVersion === 3;
  const count = r.chance(80) ? 0 : 1 + (r.next() % 3);
  const scenes = Array.from({ length: count }, (_, i) => sceneOf(r, i, v3));
  if (count > 1 && r.chance(60)) {
    scenes[1].id = scenes[0].id;
  }
  const sceneFrames = timed(r, scenes);
  const endCard =
    v3 && !r.chance(3)
      ? { frameCount: r.mostly([0, 30, 60], [301, 2.5], 40) }
      : undefined;
  const totalFrames =
    sceneFrames + (endCard?.frameCount ?? 0) + (r.chance(80) ? 1 : 0);
  const manifest = {
    schemaVersion,
    composition: r.chance(60) ? "Other" : "WorkshopFilm",
    fps: r.chance(80) ? 25 : 30,
    width: r.mostly([640, 1080], [100, 640.5], 60),
    height: r.mostly([360, 1920], [4000], 60),
    totalFrames,
    scenes,
    endCard,
  };
  Object.assign(manifest, extrasOf(r, totalFrames, v3));
  return manifest;
}
