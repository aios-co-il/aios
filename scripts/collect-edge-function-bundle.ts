#!/usr/bin/env node
/** Collects relative-import closure file contents for Supabase MCP deploy. */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseDeclaredFunctions } from "./check-edge-function-config.ts";
import { parseRelativeImports } from "./edge-function-import-graph.ts";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SUPABASE_DIR = join(REPO, "supabase");
const FUNCTIONS_DIR = join(SUPABASE_DIR, "functions");

function resolveRelativeImport(fromFile: string, spec: string): string | null {
  if (!spec.startsWith(".")) {
    return null;
  }
  const base = resolve(dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.mjs`,
    join(base, "index.ts"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return normalize(candidate);
    }
  }
  return null;
}

function collectFromEntry(absEntry: string): Map<string, string> {
  const files = new Map<string, string>();
  const queue = [normalize(absEntry)];
  const seen = new Set<string>();

  while (queue.length > 0) {
    const path = queue.pop();
    if (!path || seen.has(path)) {
      continue;
    }
    seen.add(path);
    const content = readFileSync(path, "utf8");
    const name = relative(SUPABASE_DIR, path).replaceAll("\\", "/");
    files.set(name, content);

    const source = readFileSync(path, "utf8");
    const IMPORT_RE =
      /(?:import|export)\s+(?:type\s+)?(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/g;
    for (const match of source.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (!spec?.startsWith(".")) {
        continue;
      }
      const resolved = resolveRelativeImport(path, spec);
      if (resolved && !seen.has(resolved)) {
        queue.push(resolved);
      }
    }
  }

  return files;
}

function verifyJwt(slug: string): boolean {
  const config = readFileSync(join(SUPABASE_DIR, "config.toml"), "utf8");
  const block = config.match(
    new RegExp(`\\[functions\\.${slug}\\][\\s\\S]*?(?=\\n\\[|$)`),
  )?.[0];
  if (!block) {
    return true;
  }
  const match = block.match(/verify_jwt\s*=\s*(true|false)/);
  return match ? match[1] === "true" : true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  if (!slug) {
    console.error("Usage: collect-edge-function-bundle.ts <function-slug>");
    process.exit(1);
  }
  const declared = parseDeclaredFunctions(
    readFileSync(join(SUPABASE_DIR, "config.toml"), "utf8"),
  );
  const entryRel = declared.get(slug);
  if (!entryRel) {
    console.error(`No entrypoint for ${slug}`);
    process.exit(1);
  }
  const absEntry = resolve(SUPABASE_DIR, entryRel.replace(/^\.\//, ""));
  const files = collectFromEntry(absEntry);
  console.log(
    JSON.stringify({
      slug,
      entrypoint_path: entryRel.replace(/^\.\//, ""),
      verify_jwt: verifyJwt(slug),
      files: [...files.entries()].map(([name, content]) => ({ name, content })),
    }),
  );
}
