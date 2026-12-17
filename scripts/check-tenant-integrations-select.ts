#!/usr/bin/env node
/**
 * Guard: browser code must not select('*') or api_key on tenant_integrations
 * (column grants since 20261217235000). Service-role edge paths are not scanned.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = "src";
const SOURCE = /\.(ts|tsx)$/;
const TEST = /\.test\.|\.test-fixture\.|test-support|__tests__|\.view\.test/;

const FROM = /\.from\(\s*["']tenant_integrations["']\s*\)/g;

/** Violations in one file's text. */
export function findViolations(text: string, file: string): Array<string> {
  const hits: Array<string> = [];
  for (const m of text.matchAll(FROM)) {
    const start = m.index ?? 0;
    const window = text.slice(start, start + 600);
    const select = window.match(/\.select\(\s*([^)]*)\)/);
    if (!select) {
      continue;
    }
    const arg = select[1].trim();
    const line = text.slice(0, start).split("\n").length;
    if (arg === '"*"' || arg === "'*'" || arg === "*" || arg === "") {
      hits.push(
        `${file}:${line}: select must not use '*' on tenant_integrations`,
      );
      continue;
    }
    if (/api_key/.test(arg)) {
      hits.push(
        `${file}:${line}: select must not include api_key on tenant_integrations`,
      );
    }
  }
  return hits;
}

function walk(dir: string, root: string): Array<string> {
  const out: Array<string> = [];
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) {
      out.push(...walk(path, root));
      continue;
    }
    const rel = relative(root, path);
    if (!SOURCE.test(rel) || TEST.test(rel)) {
      continue;
    }
    out.push(rel);
  }
  return out;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const files = walk(join(root, SRC), root);
  const violations = files.flatMap((file) =>
    findViolations(readFileSync(join(root, file), "utf8"), file),
  );
  if (violations.length > 0) {
    console.error(
      "tenant_integrations client select guard failed:\n" +
        violations.map((v) => `  ${v}`).join("\n"),
    );
    process.exit(1);
  }
  console.log(
    `check-tenant-integrations-select: ok (${files.length} src files scanned)`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
