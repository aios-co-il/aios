// The checks every render-job manifest passes before anything is staged: its version, size,
// scenes and frame timing.
export function assert(ok, msg) {
  if (!ok) {
    throw Error(msg);
  }
}

/**
 * The manifest's scenes in order, its end-card length and its film length, once its version,
 * dimensions, scene ids and frame timing check out.
 */
export function checkedTiming(manifest) {
  assert(
    [1, 2, 3].includes(manifest.schemaVersion) && manifest.fps === 30,
    "Invalid manifest",
  );
  assert(
    Number.isInteger(manifest.width) &&
      manifest.width >= 240 &&
      manifest.width <= 3840 &&
      Number.isInteger(manifest.height) &&
      manifest.height >= 240 &&
      manifest.height <= 3840,
    "Invalid dimensions",
  );
  assert(
    Array.isArray(manifest.scenes) &&
      manifest.scenes.length > 0 &&
      manifest.scenes.length <= 100,
    "Invalid scene count",
  );
  const sorted = [...manifest.scenes].sort((a, b) => a.order - b.order);
  let cursor = 0;
  const ids = new Set();
  for (const scene of sorted) {
    assert(
      typeof scene.id === "string" && scene.id && !ids.has(scene.id),
      "Invalid scene id",
    );
    ids.add(scene.id);
    assert(
      Number.isInteger(scene.frameCount) &&
        scene.frameCount > 0 &&
        scene.startFrame === cursor,
      "Invalid frame timing",
    );
    cursor += scene.frameCount;
  }
  const endCardFrames =
    manifest.schemaVersion === 3 && manifest.endCard
      ? manifest.endCard.frameCount
      : 0;
  assert(
    Number.isInteger(endCardFrames) &&
      endCardFrames >= 0 &&
      endCardFrames <= 300,
    "Invalid end card",
  );
  const totalFrames = cursor + endCardFrames;
  assert(
    totalFrames === manifest.totalFrames && totalFrames <= 18000,
    "Invalid totalFrames",
  );
  return { sorted, endCardFrames, totalFrames };
}
