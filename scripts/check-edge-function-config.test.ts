import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkEdgeFunctionConfig,
  parseDeclaredFunctions,
} from "./check-edge-function-config.ts";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tempDirs: Array<string> = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Creates a minimal temporary repo with `supabase/config.toml` and function folders. */
function makeTempRepo(
  configToml: string,
  functions: Record<string, Array<string>>,
): string {
  const root = mkdtempSync(join(tmpdir(), "edge-fn-config-"));
  tempDirs.push(root);

  const supabaseDir = join(root, "supabase");
  const functionsDir = join(supabaseDir, "functions");
  mkdirSync(functionsDir, { recursive: true });
  writeFileSync(join(supabaseDir, "config.toml"), configToml, "utf8");

  for (const [name, files] of Object.entries(functions)) {
    const dir = join(functionsDir, name);
    mkdirSync(dir, { recursive: true });
    for (const file of files) {
      writeFileSync(join(dir, file), "// stub\n", "utf8");
    }
  }

  return root;
}

describe("check-edge-function-config", () => {
  it("fails when a function folder has no [functions.<name>] entry in config.toml", () => {
    const root = makeTempRepo(
      `[functions.carmen-mcp]\nentrypoint = "./functions/carmen-mcp/entry.ts"\nverify_jwt = false\n`,
      {
        _shared: ["cors.ts"],
        "carmen-mcp": ["entry.ts"],
        "collaboration-mcp": ["index.ts"],
      },
    );

    const result = checkEdgeFunctionConfig(root);

    expect(result.checked).toBe(2);
    expect(result.failures).toEqual([
      "supabase/functions/collaboration-mcp has no [functions.collaboration-mcp] entry in supabase/config.toml",
    ]);
  });

  it("fails when a declared entrypoint file does not exist", () => {
    const root = makeTempRepo(
      `[functions.collaboration-mcp]\nentrypoint = "./functions/collaboration-mcp/entry.ts"\nverify_jwt = false\n`,
      {
        "collaboration-mcp": ["index.ts"],
      },
    );

    const result = checkEdgeFunctionConfig(root);

    expect(result.failures).toEqual([
      '[functions.collaboration-mcp] entrypoint "./functions/collaboration-mcp/entry.ts" in supabase/config.toml does not exist',
    ]);
  });

  it("ignores _shared and parses inline comments", () => {
    const parsed = parseDeclaredFunctions(
      `[functions.foo] # comment\nentrypoint = "./functions/foo/entry.ts"\n[auth]\nsite_url = "http://localhost"\n`,
    );

    expect(parsed.get("foo")).toBe("./functions/foo/entry.ts");
    expect(parsed.size).toBe(1);
  });

  it("fails when the same function is declared twice in config.toml", () => {
    const root = makeTempRepo(
      `[functions.collaboration-mcp]\nentrypoint = "./functions/collaboration-mcp/entry.ts"\nverify_jwt = false\n[functions.collaboration-mcp]\nentrypoint = "./functions/collaboration-mcp/entry.ts"\nverify_jwt = false\n`,
      { "collaboration-mcp": ["entry.ts"] },
    );

    const result = checkEdgeFunctionConfig(root);

    expect(result.failures).toEqual([
      "supabase/config.toml declares [functions.collaboration-mcp] more than once",
    ]);
  });

  it("passes on the repository checkout", () => {
    const result = checkEdgeFunctionConfig(REPO_ROOT);

    expect(result.checked).toBeGreaterThan(0);
    expect(result.failures).toEqual([]);
  });
});
