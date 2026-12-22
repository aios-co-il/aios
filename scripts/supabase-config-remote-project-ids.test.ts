import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const configPath = resolve(import.meta.dirname, "../supabase/config.toml");
const stagingEdgeWorkflowPath = resolve(
  import.meta.dirname,
  "../.github/workflows/staging-edge-shared-redeploy.yml",
);
const sqlTestsWorkflowPath = resolve(
  import.meta.dirname,
  "../.github/workflows/sql-tests.yml",
);

const STAGING_PROJECT_ID = "qszirhxqrecaiilxnxxe";
const PRODUCTION_PROJECT_ID = "nzuaubfalileuihehlso";
const MIN_SUPABASE_CLI_VERSION = "2.117.0";

function topLevelProjectId(config: string): string | null {
  const beforeFirstSection = /^([\s\S]*?)^\[/m.exec(config)?.[1] ?? config;
  const match = /^project_id = "([^"]+)"/m.exec(beforeFirstSection);
  return match?.[1] ?? null;
}

/** Remote `project_id` values must differ from the base id (Supabase CLI rejects duplicates). */
function duplicateRemoteBaseProjectIds(config: string): Array<string> {
  const baseId = topLevelProjectId(config);
  if (!baseId) {
    return [];
  }
  const remotePattern = /\[remotes\.([^.[\]]+)\]\s*\nproject_id = "([^"]+)"/g;
  const duplicates: Array<string> = [];

  for (const match of config.matchAll(remotePattern)) {
    const remoteName = match[1];
    const remoteId = match[2];
    if (remoteId === baseId) {
      duplicates.push(`remotes.${remoteName}`);
    }
  }

  return duplicates;
}

function remoteProjectId(config: string, remote: string): string | null {
  const match = new RegExp(
    `\\[remotes\\.${remote}\\]\\s*\\nproject_id = "([^"]+)"`,
  ).exec(config);
  return match?.[1] ?? null;
}

function setupCliVersion(workflowYaml: string): string | null {
  const match =
    /uses:\s*supabase\/setup-cli@v1\s*\n\s*with:\s*\n\s*version:\s*(\S+)/m.exec(
      workflowYaml,
    );
  return match?.[1] ?? null;
}

describe("supabase/config.toml remote project_id", () => {
  it("avoids a top-level project_id that duplicates [remotes.production]", () => {
    const config = readFileSync(configPath, "utf8");
    const dupes = duplicateRemoteBaseProjectIds(config);
    expect(dupes).toEqual([]);
  });

  it("declares staging and production remotes with distinct project ids", () => {
    const config = readFileSync(configPath, "utf8");
    expect(topLevelProjectId(config)).toBeNull();
    expect(remoteProjectId(config, "develop")).toBe(STAGING_PROJECT_ID);
    expect(remoteProjectId(config, "production")).toBe(PRODUCTION_PROJECT_ID);
  });

  it("pins staging-edge-shared-redeploy supabase CLI to the same version as sql-tests.yml", () => {
    const stagingEdge = readFileSync(stagingEdgeWorkflowPath, "utf8");
    const sqlTests = readFileSync(sqlTestsWorkflowPath, "utf8");
    const sqlTestsVersion = setupCliVersion(sqlTests);
    const stagingEdgeVersion = setupCliVersion(stagingEdge);

    expect(sqlTestsVersion).not.toBeNull();
    expect(stagingEdgeVersion).not.toBeNull();
    expect(sqlTestsVersion).toBe(MIN_SUPABASE_CLI_VERSION);
    expect(stagingEdgeVersion).toBe(sqlTestsVersion);
  });
});
