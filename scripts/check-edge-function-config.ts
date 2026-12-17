#!/usr/bin/env node
/**
 * Guard: every edge-function folder under supabase/functions/ (except _shared and
 * dotfiles) must have a [functions.<name>] entry in supabase/config.toml whose
 * entrypoint file exists. Without it, the Supabase GitHub integration never
 * deploys the function (aios#2228 / AIO-756).
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface EdgeFunctionConfigResult {
  checked: number;
  failures: Array<string>;
}

const SECTION_RE = /^\s*\[functions\.([A-Za-z0-9_-]+)\]\s*$/;
const ENTRYPOINT_RE = /^\s*entrypoint\s*=\s*"([^"]+)"/;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const { checked, failures } = checkEdgeFunctionConfig(root);

  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(`::error::${failure}`);
    }
    process.exit(1);
  }

  console.log(
    `Edge function config guard OK (${checked} functions declared in supabase/config.toml)`,
  );
}

/** Parses `[functions.<name>]` sections and their `entrypoint` values from a config.toml string. */
/** Names declared more than once as `[functions.<name>]` (invalid TOML for Supabase). */
export function duplicateFunctionSections(configToml: string): Array<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const rawLine of configToml.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const sectionMatch = line.match(SECTION_RE);
    if (!sectionMatch) {
      continue;
    }
    const name = sectionMatch[1];
    if (seen.has(name)) {
      duplicates.add(name);
    }
    seen.add(name);
  }

  return [...duplicates].sort();
}

export function parseDeclaredFunctions(
  configToml: string,
): Map<string, string | null> {
  const declared = new Map<string, string | null>();
  let current: string | null = null;

  for (const rawLine of configToml.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      continue;
    }

    const sectionMatch = line.match(SECTION_RE);
    if (sectionMatch) {
      current = sectionMatch[1];
      declared.set(current, null);
      continue;
    }

    if (line.startsWith("[")) {
      current = null;
      continue;
    }

    if (current) {
      const entryMatch = line.match(ENTRYPOINT_RE);
      if (entryMatch) {
        declared.set(current, entryMatch[1]);
      }
    }
  }

  return declared;
}

/** Checks that every function folder under `supabase/functions/` is declared in `supabase/config.toml`. */
export function checkEdgeFunctionConfig(
  root: string,
): EdgeFunctionConfigResult {
  const supabaseDir = join(root, "supabase");
  const functionsDir = join(supabaseDir, "functions");
  const configPath = join(supabaseDir, "config.toml");
  const failures: Array<string> = [];
  const configToml = readFileSync(configPath, "utf8");

  for (const name of duplicateFunctionSections(configToml)) {
    failures.push(
      `supabase/config.toml declares [functions.${name}] more than once`,
    );
  }

  const declared = parseDeclaredFunctions(configToml);
  const folders = readdirSync(functionsDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith("_") &&
        !entry.name.startsWith("."),
    )
    .map((entry) => entry.name)
    .sort();

  for (const folder of folders) {
    if (!declared.has(folder)) {
      failures.push(
        `supabase/functions/${folder} has no [functions.${folder}] entry in supabase/config.toml`,
      );
      continue;
    }

    const entrypoint = declared.get(folder);
    if (entrypoint && !existsSync(resolve(supabaseDir, entrypoint))) {
      failures.push(
        `[functions.${folder}] entrypoint "${entrypoint}" in supabase/config.toml does not exist`,
      );
    }
  }

  return { checked: folders.length, failures };
}
