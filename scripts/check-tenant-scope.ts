#!/usr/bin/env node
/**
 * Guard: edge functions read tenant tables with the service role, which skips
 * RLS, so each read names its tenant in code (TENANT_ISOLATION.md). A read of
 * a tenant table without a tenant_id filter, or with a list of tenants
 * (`.in("tenant_id", …)`, the pattern behind the DMM↔MarketingCaptain Carmen
 * leak, #1684), fails unless the line above it says why:
 * `// tenant-scope: <reason>`. Reads that predate the guard are counted per
 * file in tenant-scope-baseline.json and may only go down.
 *
 * `node scripts/check-tenant-scope.ts --write-baseline` rewrites the baseline.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  compareToBaseline,
  countFindings,
  type Counts,
} from "./check-tenant-scope-counts.ts";

export const BASELINE_PATH = "scripts/tenant-scope-baseline.json";

const TYPES_PATH = "supabase/functions/_shared/database.types.ts";

/** The comment that marks a deliberate read, on one of the 3 lines above it. */
const REASON = /\/\/\s*tenant-scope:\s*\S/;

/** A read's statement ends at a semicolon or a blank line, or after this much. */
const MAX_STATEMENT_CHARS = 1500;

/** One read that needs a reason. */
export type Finding = {
  path: string;
  line: number;
  table: string;
  kind: "unscoped" | "tenantList";
};

// Runs after the constants above: they are not hoisted like the functions.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runGuard(
    resolve(dirname(fileURLToPath(import.meta.url)), ".."),
    process.argv.includes("--write-baseline"),
  );
}

/** Public tables whose generated Row type has a tenant_id column. */
export function tenantTables(typesSource: string): Set<string> {
  const tables = new Set<string>();
  const table = /^ {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/gm;
  for (const match of typesSource.matchAll(table)) {
    if (/\btenant_id\??:/.test(match[2])) {
      tables.add(match[1]);
    }
  }
  return tables;
}

/** Whether the guard reads `path`: edge code, not tests, fixtures or types. */
export function isGuardedPath(path: string): boolean {
  if (!/^supabase\/functions\/.*\.(ts|mjs|js)$/.test(path)) {
    return false;
  }
  return !/(\.test\.|\.test-fixture\.|\/tests?\/|[Ff]ixture|database\.types\.ts$)/.test(
    path,
  );
}

/** Reads of a tenant table in one file that have no tenant_id filter or use a tenant list, without a reason. */
export function findReads(
  path: string,
  source: string,
  tables: Set<string>,
): Array<Finding> {
  const findings: Array<Finding> = [];
  const lines = source.split("\n");

  for (const match of source.matchAll(/\.from\(\s*["'`](\w+)["'`]\s*\)/g)) {
    const table = match[1];
    if (!tables.has(table)) {
      continue;
    }

    const statement = statementAt(source, match.index);
    if (
      !/\.select\(/.test(statement) ||
      /\.(insert|upsert|update|delete)\(/.test(statement)
    ) {
      continue;
    }

    const kind = readKind(statement);
    if (!kind) {
      continue;
    }

    const line = source.slice(0, match.index).split("\n").length;
    const above = lines.slice(Math.max(0, line - 4), line).join("\n");
    if (!REASON.test(above)) {
      findings.push({ path, line, table, kind });
    }
  }
  return findings;
}

/** Which reason a read needs: none when it filters by one tenant_id. */
function readKind(statement: string): Finding["kind"] | null {
  if (!/tenant_id/.test(statement)) {
    return "unscoped";
  }
  return /\.in\(\s*["'`]tenant_id["'`]/.test(statement) ? "tenantList" : null;
}

/** The text from a `.from(` to the end of its statement. */
function statementAt(source: string, start: number): string {
  const rest = source.slice(start, start + MAX_STATEMENT_CHARS);
  const end = rest.search(/;\s*\n|\n\s*\n/);
  return end > 0 ? rest.slice(0, end) : rest;
}

/** Checks every tracked edge file under `root`; exits 1 when a count rises. */
function runGuard(root: string, writeBaseline: boolean): void {
  const tables = tenantTables(readFileSync(join(root, TYPES_PATH), "utf8"));
  const findings = execFileSync(
    "git",
    ["ls-files", "-z", "supabase/functions"],
    {
      cwd: root,
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter(isGuardedPath)
    .flatMap((path) =>
      findReads(path, readFileSync(join(root, path), "utf8"), tables),
    );
  const counts = countFindings(findings);

  if (writeBaseline) {
    const sorted = Object.fromEntries(
      Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
    );
    writeFileSync(
      join(root, BASELINE_PATH),
      `${JSON.stringify(sorted, null, 2)}\n`,
    );
    console.log(
      `Wrote ${BASELINE_PATH}: ${findings.length} reads in ${Object.keys(sorted).length} files.`,
    );
    return;
  }

  const baseline = JSON.parse(
    readFileSync(join(root, BASELINE_PATH), "utf8"),
  ) as Counts;
  const errors = compareToBaseline(counts, baseline, findings);
  if (errors.length > 0) {
    console.error(
      "Edge functions read tenant tables with the service role, which skips RLS. Filter each new read by tenant_id " +
        "(one tenant, not a list), or put `// tenant-scope: <reason>` on the line above it (TENANT_ISOLATION.md):",
    );
    for (const error of errors) {
      console.error(`  ${error}`);
    }
    process.exit(1);
  }
}
