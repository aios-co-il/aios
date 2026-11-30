import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import { comparisonBase, regressions } from "./check-lint-regressions.ts";

/** Mirrors ESLint's diagnostic format so the gate compares counted lines. */
function size(count: number) {
  return {
    ruleId: "max-lines",
    message: `File has too many lines (${count}). Maximum allowed is 150.`,
  };
}

describe("lint regression gate", () => {
  it("blocks new oversized files and growth, allowing unchanged or shrinking inherited violations", () => {
    expect(regressions([size(151)], [])).toHaveLength(1);
    expect(regressions([size(170)], [size(160)])).toHaveLength(1);
    expect(regressions([size(160)], [size(160)])).toEqual([]);
    expect(regressions([size(155)], [size(160)])).toEqual([]);
  });

  it("blocks additional restricted imports without requiring inherited cleanup", () => {
    const warning = {
      ruleId: "no-restricted-imports",
      message: "Reuse the injected client",
    };
    expect(regressions([warning], [])).toHaveLength(1);
    expect(regressions([warning], [warning])).toEqual([]);
    expect(regressions([warning, warning], [warning])).toHaveLength(1);
  });

  it("reads the active ESLint limits, ignoring blank lines and comments", async () => {
    const eslint = new ESLint();
    const source = "// comment\n\n" + "void 0;\n".repeat(151);
    const [runtime] = await eslint.lintText(source, {
      filePath: "supabase/functions/run-ai-agent/executors/lint-probe.ts",
    });
    const [test] = await eslint.lintText(source, {
      filePath: "supabase/functions/run-ai-agent/executors/lint-probe.test.ts",
    });

    expect(
      runtime.messages.some((message) => message.ruleId === "max-lines"),
    ).toBe(true);
    expect(
      test.messages.some((message) => message.ruleId === "max-lines"),
    ).toBe(false);
  });

  it("rejects aliased client factories but permits client types and test fixtures", async () => {
    const eslint = new ESLint();
    for (const source of [
      'import { serviceClient as make } from "../../_shared/supabase-clients.ts"; void make;',
      'import { createClient as make } from "https://esm.sh/@supabase/supabase-js@2.75.0"; void make;',
    ]) {
      const [runtime] = await eslint.lintText(source, {
        filePath: "supabase/functions/run-ai-agent/executors/lint-probe.ts",
      });
      const [test] = await eslint.lintText(source, {
        filePath:
          "supabase/functions/run-ai-agent/executors/lint-probe.test-fixture.ts",
      });

      expect(
        runtime.messages.some(
          (message) => message.ruleId === "no-restricted-imports",
        ),
      ).toBe(true);
      expect(
        test.messages.some(
          (message) => message.ruleId === "no-restricted-imports",
        ),
      ).toBe(false);
    }
    const [types] = await eslint.lintText(
      'import type { SupabaseClient } from "@supabase/supabase-js"; export type Client = SupabaseClient;',
      { filePath: "supabase/functions/run-ai-agent/executors/lint-probe.ts" },
    );
    expect(
      types.messages.some(
        (message) => message.ruleId === "no-restricted-imports",
      ),
    ).toBe(false);
  });
});

describe("branch comparison", () => {
  it("excludes upstream-only file reductions from a stale feature branch", () => {
    const cwd = mkdtempSync(join(tmpdir(), "lint-base-"));
    /** Run Git in the isolated branch-history fixture. */
    function git(args: Array<string>): string {
      return execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }).trim();
    }
    /** Commit fixture contents without relying on machine Git identity. */
    function commit() {
      git(["add", "."]);
      git([
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.com",
        "commit",
        "-m",
        "fixture",
      ]);
    }

    try {
      git(["init"]);
      writeFileSync(join(cwd, "upstream.ts"), "void 0;\n".repeat(180));
      commit();
      const common = git(["rev-parse", "HEAD"]);
      git(["branch", "target"]);
      git(["checkout", "-b", "feature"]);
      writeFileSync(join(cwd, "feature.ts"), "void 1;\n");
      commit();
      git(["checkout", "target"]);
      writeFileSync(join(cwd, "upstream.ts"), "void 0;\n");
      commit();
      git(["checkout", "feature"]);

      const base = comparisonBase("target", cwd);

      expect(base).toBe(common);
      expect(git(["diff", "--name-only", base, "HEAD"])).toBe("feature.ts");
      expect(git(["diff", "--name-only", "target", "HEAD"])).toContain(
        "upstream.ts",
      );
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
