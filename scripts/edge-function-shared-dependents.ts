#!/usr/bin/env node
/**
 * Lists edge-function slugs that must redeploy when `_shared` files change.
 * The Supabase GitHub integration only bundles folders with diffs; importers keep
 * stale shared code until redeployed (aios — meeting-bot bot-name-trim).
 */

import { readFileSync } from "node:fs";
import { dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseDeclaredFunctions } from "./check-edge-function-config.ts";
import {
  filesImportingFrom,
  functionSlugForFile,
  listFunctionTypeScriptFiles,
} from "./edge-function-import-graph.ts";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");

/** Declared slugs that import any of the changed `_shared` paths (transitively). */
export function edgeFunctionsForSharedChanges(
  changedSharedRelPaths: Array<string>,
  root = REPO_ROOT,
): Array<string> {
  const functionsDir = join(root, "supabase", "functions");
  const sharedDir = join(functionsDir, "_shared");
  const configPath = join(root, "supabase", "config.toml");
  const declared = parseDeclaredFunctions(readFileSync(configPath, "utf8"));

  const changedAbs = changedSharedRelPaths
    .map((p) => normalize(resolve(root, p)))
    .filter((p) => p.startsWith(sharedDir + "/") || p === sharedDir);

  if (changedAbs.length === 0) {
    return [];
  }

  const affected = filesImportingFrom(
    changedAbs,
    listFunctionTypeScriptFiles(functionsDir),
  );
  const slugs = new Set<string>();

  for (const file of affected) {
    const slug = functionSlugForFile(file, functionsDir);
    if (slug && declared.has(slug)) {
      slugs.add(slug);
    }
  }

  return [...slugs].sort();
}

function parseArgv(argv: Array<string>): Array<string> {
  const paths: Array<string> = [];
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      continue;
    }
    paths.push(arg);
  }
  return paths;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const paths = parseArgv(process.argv);
  if (paths.length === 0) {
    console.error(
      "Usage: edge-function-shared-dependents.ts <supabase/functions/_shared/…> [more…]",
    );
    process.exit(1);
  }
  const slugs = edgeFunctionsForSharedChanges(paths);
  if (slugs.length === 0) {
    console.error(
      "No declared edge functions import the given _shared paths; nothing to redeploy.",
    );
    process.exit(0);
  }
  console.log(slugs.join(" "));
}
