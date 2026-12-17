import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const configPath = resolve(import.meta.dirname, "../supabase/config.toml");

/** Remote `project_id` values must differ from the base id (Supabase CLI rejects duplicates). */
function duplicateRemoteBaseProjectIds(config: string): Array<string> {
  const baseMatch = /^project_id = "([^"]+)"/m.exec(config);
  if (!baseMatch) {
    return [];
  }
  const baseId = baseMatch[1];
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

describe("supabase/config.toml remote project_id", () => {
  it("does not repeat the base project_id under [remotes.*]", () => {
    const config = readFileSync(configPath, "utf8");
    const dupes = duplicateRemoteBaseProjectIds(config);
    expect(dupes).toEqual([]);
  });
});
