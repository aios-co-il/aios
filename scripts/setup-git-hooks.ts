import install from "husky";
import { execFileSync } from "node:child_process";
import { accessSync, constants, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Deploy archives have no Git checkout; CI runs the checks in its workflow.
const root = dirname(dirname(fileURLToPath(import.meta.url)));
if (!process.env.CI && existsSync(join(root, ".git"))) {
  process.chdir(root);
  const error = install();
  if (error) {
    throw new Error(`Git hook setup failed: ${error}`);
  }
  const hooksPath = execFileSync("git", ["config", "--get", "core.hooksPath"], {
    encoding: "utf8",
  }).trim();
  if (hooksPath !== ".husky/_") {
    throw new Error(`Unexpected Git hooks path: ${hooksPath}`);
  }
  for (const hook of ["pre-commit", "pre-push"]) {
    accessSync(join(root, hooksPath, hook), constants.X_OK);
    accessSync(join(root, ".husky", hook), constants.R_OK);
  }
  console.log("Worktree Git hooks installed and verified.");
}
