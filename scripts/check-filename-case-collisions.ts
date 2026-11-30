// Fails when two tracked paths differ only in letter case. Linux accepts both,
// but macOS and Windows resolve imports to the wrong file and break the typecheck.
// Module files also collide by stem: `GoogleAdCard.tsx` and `googleAdCard.ts` are
// distinct paths, yet the import `./GoogleAdCard` resolves to either one.
import { execFileSync } from "node:child_process";

const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

const MODULE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;

function collisionKey(path: string): string {
  return path.replace(MODULE_EXTENSION, "").toLowerCase();
}

const byKey = new Map<string, Array<string>>();
for (const path of tracked) {
  const key = collisionKey(path);
  byKey.set(key, [...(byKey.get(key) ?? []), path]);
}

// The same stem in the same case with another extension (`a.ts`, `a.tsx`) is not
// a case collision, so keep only groups whose stems differ.
const collisions = [...byKey.values()].filter(
  (paths) =>
    new Set(paths.map((path) => path.replace(MODULE_EXTENSION, ""))).size > 1,
);

if (collisions.length > 0) {
  for (const paths of collisions) {
    console.error(`Paths differ only in case: ${paths.join(" | ")}`);
  }
  process.exit(1);
}
