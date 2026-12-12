#!/usr/bin/env node
/**
 * Guard: edge functions identify their caller through a shared helper, not a direct
 * auth.getUser(). The helpers (_shared/security.ts requireAuth and the others that import
 * _shared/oauth-client-token.ts) refuse tokens Supabase Auth issued to an OAuth client, which
 * are meant for claude-byo-mcp only; a direct getUser() would accept them as the user.
 *
 * The functions that still call getUser() directly are counted per function folder
 * (supabase/functions/<name>; per file under _shared) in direct-get-user-baseline.json, so
 * moving a call between files of one function changes nothing. A count may only go down,
 * and a new function may not start.
 * `node scripts/check-direct-get-user.ts --write-baseline` rewrites the baseline.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BASELINE_PATH = "scripts/direct-get-user-baseline.json";
const FUNCTIONS_DIR = "supabase/functions";
const SOURCE = /\.(ts|tsx|mjs|js)$/;
const TEST = /\.test\.|\.test-fixture\.|test-helpers?\.|__tests__/;
const CALL = /\.auth\.getUser\s*\(/g;

/** Helpers that call getUser() after refusing OAuth client tokens. */
export const GUARDED_HELPERS = new Set([
  "supabase/functions/_shared/security.ts",
  "supabase/functions/_shared/automation-run-auth.ts",
  "supabase/functions/_shared/user-admin/member-admin-store.ts",
  "supabase/functions/_shared/ad-tools/store.ts",
  "supabase/functions/_shared/google-oauth/connect-request.ts",
  "supabase/functions/_shared/google-oauth/connect-handoff.ts",
  "supabase/functions/_shared/seo/client-gsc-access.ts",
  "supabase/functions/sync-facebook-leads/caller-access.ts",
]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  runGuard(root, process.argv.includes("--write-baseline"));
}

/** The baseline key of a source file: its function folder, or the file itself under _shared. */
export function baselineKey(file: string): string {
  const parts = file.split("/");
  return parts[2] === "_shared" ? file : parts.slice(0, 3).join("/");
}

/** Direct getUser() calls in one source text. */
export function countDirectCalls(source: string): number {
  return source.match(CALL)?.length ?? 0;
}

/** What breaks the rule: files above their baseline count or new to it, and stale entries. */
export function compareToBaseline(
  counts: Record<string, number>,
  baseline: Record<string, number>,
): { over: Array<string>; stale: Array<string> } {
  const over = Object.entries(counts)
    .filter(([file, n]) => n > (baseline[file] ?? 0))
    .map(
      ([file, n]) =>
        `${file}: ${n} direct getUser() (baseline ${baseline[file] ?? 0})`,
    );
  const stale = Object.entries(baseline)
    .filter(([file, n]) => (counts[file] ?? 0) < n)
    .map(([file]) => file);
  return { over, stale };
}

function sourceFiles(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" ? [] : sourceFiles(path);
    }
    return SOURCE.test(entry.name) && !TEST.test(entry.name) ? [path] : [];
  });
}

function directCounts(root: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const path of sourceFiles(resolve(root, FUNCTIONS_DIR))) {
    const file = relative(root, path);
    const n = GUARDED_HELPERS.has(file)
      ? 0
      : countDirectCalls(readFileSync(path, "utf8"));
    if (n > 0) {
      const key = baselineKey(file);
      counts[key] = (counts[key] ?? 0) + n;
    }
  }
  return counts;
}

function runGuard(root: string, write: boolean): void {
  const counts = directCounts(root);
  const baselinePath = resolve(root, BASELINE_PATH);
  if (write) {
    const sorted = Object.fromEntries(
      Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
    );
    writeFileSync(baselinePath, `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(
      `Direct getUser baseline: ${Object.keys(sorted).length} entries written.`,
    );
    return;
  }
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8")) as Record<
    string,
    number
  >;
  const { over, stale } = compareToBaseline(counts, baseline);
  for (const line of over) {
    console.error(
      `::error::${line}. Identify the caller with requireAuth (_shared/security.ts) or refuse isOAuthClientToken first.`,
    );
  }
  if (stale.length > 0) {
    console.error(
      `::error::Fewer direct getUser() calls than ${BASELINE_PATH} records in ${stale.join(", ")}; run node scripts/check-direct-get-user.ts --write-baseline.`,
    );
  }
  if (over.length > 0 || stale.length > 0) {
    process.exit(1);
  }
  console.log(
    `Direct getUser: ${Object.keys(counts).length} entries, none above the baseline.`,
  );
}
