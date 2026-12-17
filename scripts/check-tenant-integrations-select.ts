#!/usr/bin/env node
/**
 * Guard: browser code must not select('*') or api_key on tenant_integrations
 * (column grants since 20261217235000). Never use TENANT_INTEGRATION_PUBLIC_COLUMNS
 * on other tables. Service-role edge paths are not scanned.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = "src";
const SOURCE = /\.(ts|tsx)$/;
const TEST = /\.test\.|\.test-fixture\.|test-support|__tests__|\.view\.test/;

const FROM_TABLE = /\.from\(\s*["']([^"']+)["']\s*\)/g;

const TI_PUBLIC_PROJECTION = /TENANT_INTEGRATION_PUBLIC_COLUMNS/;

/** Index of the closing `)` for `(` at openParen. */
export function findMatchingParen(text: string, openParen: number): number {
  let depth = 0;
  let quote: '"' | "'" | "`" | null = null;
  for (let i = openParen; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return text.length - 1;
}

/** The first `.select(...)` in a PostgREST chain after `.from(...)`, if any. */
export function selectArgAfterFrom(
  text: string,
  fromIndex: number,
): { arg: string; line: number } | null {
  const fromEnd =
    fromIndex + text.slice(fromIndex).match(/^\.from\([^)]*\)/)![0].length;
  let pos = fromEnd;
  while (pos < text.length) {
    const rest = text.slice(pos);
    const chain = rest.match(/^\s*\.(\w+)\s*\(/);
    if (!chain) {
      break;
    }
    const method = chain[1];
    const openParen = pos + chain[0].length - 1;
    const closeParen = findMatchingParen(text, openParen);
    if (method === "select") {
      const arg = text.slice(openParen + 1, closeParen).trim();
      const line = text.slice(0, fromIndex).split("\n").length;
      return { arg, line };
    }
    pos = closeParen + 1;
  }
  return null;
}

function isStarSelect(arg: string): boolean {
  if (!arg) {
    return true;
  }
  if (arg === '"*"' || arg === "'*'" || arg === "*" || arg === "`*`") {
    return true;
  }
  return false;
}

/** Violations in one file's text. */
export function findViolations(text: string, file: string): Array<string> {
  const hits: Array<string> = [];
  for (const m of text.matchAll(FROM_TABLE)) {
    const table = m[1];
    const fromIndex = m.index ?? 0;
    const select = selectArgAfterFrom(text, fromIndex);
    if (!select) {
      continue;
    }
    const { arg, line } = select;
    const loc = `${file}:${line}`;

    if (table === "tenant_integrations") {
      if (isStarSelect(arg)) {
        hits.push(`${loc}: select must not use '*' on tenant_integrations`);
        continue;
      }
      if (/api_key/.test(arg)) {
        hits.push(
          `${loc}: select must not include api_key on tenant_integrations`,
        );
      }
      continue;
    }

    if (TI_PUBLIC_PROJECTION.test(arg)) {
      hits.push(
        `${loc}: TENANT_INTEGRATION_PUBLIC_COLUMNS used with .from("${table}")`,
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
