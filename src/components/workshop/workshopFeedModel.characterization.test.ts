import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { storagePathsIn, withSignedUrls } from "./artifactSignedUrls";
import { fallbackNote } from "./clipFallbackNote";
import type { WorkshopArtifact } from "./workshopFeedModel";

/** Pins the signed-link and clip-engine helpers over a seeded grid, so moving them changes nothing. */

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function pick<T>(random: () => number, list: Array<T>): T {
  return list[Math.floor(random() * list.length)];
}

const URLS = [
  null,
  "",
  "a/b.mp4",
  "t/1/x.png",
  "https://cdn.example/x.png",
  "HTTP://cdn.example/y.jpg",
  "data:image/png;base64,AA",
  "blob:abc",
  "a/b.mp4",
];
const ENGINES: Array<unknown> = [
  undefined,
  "",
  "elevenlabs",
  "higgsfield",
  "kling",
  "mock",
  "runway",
  7,
  null,
];

function artifact(random: () => number, index: number): WorkshopArtifact {
  const meta: Record<string, unknown> = {};
  const from = pick(random, ENGINES);
  const provider = pick(random, ENGINES);
  if (from !== undefined) {
    meta.fallback_from = from;
  }
  if (provider !== undefined) {
    meta.provider = provider;
  }
  return {
    id: `a${index}`,
    item_id: "i1",
    kind: "clip",
    folder: "video/clips",
    title: "",
    status: "ready",
    url: pick(random, URLS),
    thumb_url: pick(random, URLS),
    meta,
    created_at: "2026-12-12T00:00:00Z",
  };
}

function run(seed: number) {
  const random = rng(seed);
  const rows = Array.from({ length: 1 + Math.floor(random() * 5) }, (_, i) =>
    artifact(random, i),
  );
  const paths = storagePathsIn(rows);
  const signed = Object.fromEntries(
    paths.filter(() => random() < 0.7).map((path) => [path, `signed:${path}`]),
  );
  return {
    paths,
    rows: withSignedUrls(rows, signed),
    notes: rows.map(fallbackNote),
  };
}

test("signed links and clip notes keep their answers over 600 seeds", () => {
  const results = Array.from({ length: 600 }, (_, seed) => run(seed));
  const digest = createHash("sha256")
    .update(JSON.stringify(results))
    .digest("hex");
  expect(digest).toBe(
    "f0c6b9ae48db55ab564b516d9b9d9ee38c1c73de095a54fbb6aea628599fa4c2",
  );
});
