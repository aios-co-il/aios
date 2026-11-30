import { execFileSync } from "node:child_process";
import {
  accessSync,
  constants,
  cpSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("installs executable hooks in a linked worktree that shares dependencies", () => {
  const directory = mkdtempSync(join(tmpdir(), "aios-hooks-"));
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  const repo = join(directory, "repo");
  const worktree = join(directory, "worktree");
  mkdirSync(join(repo, "scripts"), { recursive: true });
  mkdirSync(join(repo, ".husky"));
  cpSync(
    join(root, "scripts/setup-git-hooks.ts"),
    join(repo, "scripts/setup-git-hooks.ts"),
  );
  writeFileSync(join(repo, "package.json"), '{"type":"module"}');
  for (const hook of ["pre-commit", "pre-push"]) {
    writeFileSync(join(repo, ".husky", hook), "exit 0\n");
  }

  try {
    /** Run Git in the isolated fixture repository. */
    function git(args: Array<string>) {
      return execFileSync("git", args, { cwd: repo, stdio: "pipe" });
    }
    git(["init"]);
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
    git(["worktree", "add", "-b", "fixture", worktree]);
    symlinkSync(
      join(root, "node_modules"),
      join(worktree, "node_modules"),
      "dir",
    );

    const output = execFileSync(
      process.execPath,
      ["scripts/setup-git-hooks.ts"],
      {
        cwd: worktree,
        env: { ...process.env, CI: "", HUSKY: "" },
        encoding: "utf8",
      },
    );

    expect(output).toContain("installed and verified");
    for (const hook of ["pre-commit", "pre-push"]) {
      accessSync(join(worktree, ".husky/_", hook), constants.X_OK);
    }
    expect(
      execFileSync("git", ["config", "--get", "core.hooksPath"], {
        cwd: worktree,
        encoding: "utf8",
      }).trim(),
    ).toBe(".husky/_");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
