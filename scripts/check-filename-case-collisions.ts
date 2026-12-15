// Fails when two tracked paths differ only in letter case. Linux accepts both,
// but macOS and Windows resolve imports to the wrong file and break the typecheck.
// Module files also collide by stem: `GoogleAdCard.tsx` and `googleAdCard.ts` are
// distinct paths, yet the import `./GoogleAdCard` resolves to either one.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const MODULE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;

function groupBy(
  paths: Array<string>,
  key: (path: string) => string,
): Array<Array<string>> {
  const groups = new Map<string, Array<string>>();

  for (const path of paths) {
    groups.set(key(path), [...(groups.get(key(path)) ?? []), path]);
  }

  return [...groups.values()].filter((group) => group.length > 1);
}

/** Groups of paths that differ only in case, or only in case plus module extension. */
export function findCaseCollisions(paths: Array<string>): Array<Array<string>> {
  const sameName = groupBy(paths, (path) => path.toLowerCase());

  // The same stem in the same case with another extension (`a.ts`, `a.tsx`) is not
  // a case collision, so keep only stem groups whose spellings differ.
  const sameStem = groupBy(paths, (path) =>
    path.replace(MODULE_EXTENSION, "").toLowerCase(),
  ).filter(
    (group) =>
      new Set(group.map((path) => path.replace(MODULE_EXTENSION, ""))).size > 1,
  );

  const reported = new Set(sameName.flat());

  return [
    ...sameName,
    ...sameStem.filter((group) => !group.every((path) => reported.has(path))),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  const collisions = findCaseCollisions(tracked);

  if (collisions.length > 0) {
    for (const paths of collisions) {
      console.error(`Paths differ only in case: ${paths.join(" | ")}`);
    }
    process.exit(1);
  }
}
