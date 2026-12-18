import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve } from "node:path";

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/g;

function isTypeScriptFile(path: string): boolean {
  return path.endsWith(".ts") || path.endsWith(".tsx") || path.endsWith(".mjs");
}

function walkTypeScriptFiles(dir: string, out: Array<string>): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTypeScriptFiles(full, out);
      continue;
    }
    if (isTypeScriptFile(full)) {
      out.push(full);
    }
  }
}

export function listFunctionTypeScriptFiles(
  functionsDir: string,
): Array<string> {
  const out: Array<string> = [];
  walkTypeScriptFiles(functionsDir, out);
  return out;
}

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
    if (existsSync(candidate) && isTypeScriptFile(candidate)) {
      return normalize(candidate);
    }
  }
  return null;
}

/** Parses relative `from "./…"` imports in a TypeScript file. */
export function parseRelativeImports(filePath: string): Array<string> {
  const source = readFileSync(filePath, "utf8");
  const specs: Array<string> = [];
  for (const match of source.matchAll(IMPORT_RE)) {
    const spec = match[1];
    if (!spec?.startsWith(".")) {
      continue;
    }
    const resolved = resolveRelativeImport(filePath, spec);
    if (resolved) {
      specs.push(resolved);
    }
  }
  return specs;
}

/** Reverse-import closure from the given absolute file paths. */
export function filesImportingFrom(
  changedFiles: Iterable<string>,
  allFiles: Iterable<string>,
): Set<string> {
  const changed = new Set([...changedFiles].map(normalize));
  const importers = new Map<string, Set<string>>();

  for (const file of allFiles) {
    for (const dep of parseRelativeImports(file)) {
      const set = importers.get(dep) ?? new Set<string>();
      set.add(file);
      importers.set(dep, set);
    }
  }

  const affected = new Set<string>(changed);
  const queue = [...changed];
  while (queue.length > 0) {
    const path = queue.pop();
    if (!path) {
      continue;
    }
    for (const importer of importers.get(path) ?? []) {
      if (affected.has(importer)) {
        continue;
      }
      affected.add(importer);
      queue.push(importer);
    }
  }
  return affected;
}

/** Edge-function slug for a file under `supabase/functions/<slug>/`. */
export function functionSlugForFile(
  filePath: string,
  functionsDir: string,
): string | null {
  const rel = relative(functionsDir, filePath);
  if (rel.startsWith("_shared") || rel.startsWith("..")) {
    return null;
  }
  const slash = rel.indexOf("/");
  if (slash === -1) {
    return null;
  }
  return rel.slice(0, slash);
}
