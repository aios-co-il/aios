// Copies a manifest's media into the bundle's public folder, refusing names that leave it.
import { copyFile, mkdir, realpath } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import { assert } from "./check.mjs";

const SAFE_NAME = /^[a-z0-9][a-z0-9._-]*$/i;

export async function stageFile(root, publicDir, name) {
  assert(
    typeof name === "string" && SAFE_NAME.test(name),
    "Invalid media name",
  );
  const source = await realpath(join(root, name));
  assert(
    source.startsWith(root + sep),
    "Media must stay in the manifest folder",
  );
  const target = join(publicDir, name);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
  return name;
}
