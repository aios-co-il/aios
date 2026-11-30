import { ESLint } from "eslint";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const gatedRules = new Set(["max-lines", "no-restricted-imports"]);
type Message = { ruleId: string | null; message: string };

/** Compare ESLint's own counted lines and restricted imports with the base. */
export function regressions(
  current: Array<Message>,
  previous: Array<Message>,
): Array<Message> {
  const previousLines = previous.find(
    (message) => message.ruleId === "max-lines",
  );
  const budget = new Map<string, number>();
  for (const message of previous) {
    const key = messageKey(message);
    budget.set(key, (budget.get(key) ?? 0) + 1);
  }
  return current.filter((message) => {
    if (!gatedRules.has(message.ruleId ?? "")) {
      return false;
    }
    if (message.ruleId === "max-lines") {
      const count = Number(message.message.match(/\((\d+)\)/)?.[1]);
      const oldCount = Number(previousLines?.message.match(/\((\d+)\)/)?.[1]);
      return !(
        Number.isFinite(count) &&
        Number.isFinite(oldCount) &&
        count <= oldCount
      );
    }
    const key = messageKey(message);
    const remaining = budget.get(key) ?? 0;
    budget.set(key, remaining - 1);
    return remaining < 1;
  });
}

/** Keep ESLint's count in the key so growth of an oversized file fails too. */
function messageKey(message: Message): string {
  return `${message.ruleId}:${message.message}`;
}

/** Lint changed source against the same active ESLint config at both revisions. */
async function main() {
  const staged = process.argv[2] === "--staged";
  const requestedBase = staged ? "HEAD" : process.argv[2];
  if (!requestedBase || requestedBase.startsWith("-")) {
    throw new Error(
      "Usage: node scripts/check-lint-regressions.ts <base-revision> | --staged",
    );
  }
  const base = staged ? requestedBase : comparisonBase(requestedBase);
  const files = git([
    "diff",
    ...(staged ? ["--cached"] : []),
    "--name-only",
    "--diff-filter=ACMR",
    "-z",
    base,
    ...(staged ? [] : ["HEAD"]),
  ])
    .split("\0")
    .filter((file) => /\.(?:[cm]?js|tsx?)$/.test(file));
  const eslint = new ESLint();
  let failures = 0;
  for (const file of files) {
    if (await eslint.isPathIgnored(file)) {
      continue;
    }
    const current = staged
      ? git(["show", `:${file}`])
      : git(["show", `HEAD:${file}`]);
    let previous = "";
    // New files have no baseline; Git failures for an existing path stay loud.
    if (git(["ls-tree", base, "--", file]).trim()) {
      previous = git(["show", `${base}:${file}`]);
    }
    const [now] = await eslint.lintText(current, { filePath: file });
    const [before] = await eslint.lintText(previous, { filePath: file });
    for (const message of regressions(now.messages, before.messages)) {
      console.error(`${file}: ${message.ruleId}: ${message.message}`);
      failures++;
    }
  }
  if (failures) {
    process.exitCode = 1;
  }
}

/** Exclude upstream-only changes when a branch is behind its target. */
export function comparisonBase(base: string, cwd = process.cwd()): string {
  return git(["merge-base", base, "HEAD"], cwd).trim();
}

/** Git arguments are passed directly, including paths containing spaces. */
function git(args: Array<string>, cwd = process.cwd()): string {
  return execFileSync("git", args, {
    encoding: "utf8",
    cwd,
    maxBuffer: 32 * 1024 * 1024,
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  await main();
}
