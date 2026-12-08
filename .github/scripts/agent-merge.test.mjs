import { expect, test } from "vitest";
import {
  agentMergeBlocker,
  blockedFiles,
  setByThisWorkflow,
} from "./agent-merge.ts";

const eligible = {
  baseRef: "develop",
  baseRepo: "aios-co-il/aios",
  headRepo: "aios-co-il/aios",
  draft: false,
  listedFileCount: 2,
  changedFileCount: 2,
  files: ["src/App.tsx", "supabase/migrations/20261206000000_x.sql"],
};

test("a ready same-repo PR to develop outside the rule paths qualifies", () => {
  expect(agentMergeBlocker(eligible)).toBe(null);
});

test("refuses main, forks and drafts", () => {
  expect(agentMergeBlocker({ ...eligible, baseRef: "main" })).toMatch(
    /not develop/,
  );
  expect(agentMergeBlocker({ ...eligible, headRepo: "someone/aios" })).toMatch(
    /fork/,
  );
  expect(agentMergeBlocker({ ...eligible, headRepo: null })).toMatch(/fork/);
  expect(agentMergeBlocker({ ...eligible, draft: true })).toMatch(/draft/);
});

test("refuses changes to agent rules and workflows", () => {
  const files = [
    ".github/workflows/ci-frontend.yml",
    ".claude/hooks/push-review-gate.ts",
    "docs/agents/releases.md",
    "AGENTS.md",
    "CODING_STANDARDS.md",
  ];
  expect(agentMergeBlocker({ ...eligible, files })).toMatch(/agent rules/);
  expect(blockedFiles(files)).toEqual(files);
});

test("matches root files exactly, not by prefix", () => {
  expect(
    blockedFiles([
      "docs/AGENTS.md",
      "AGENTS.md.bak",
      "docs/agents-overview.md",
    ]),
  ).toEqual([]);
});

test("refuses a PR whose file list is incomplete or over GitHub's cap", () => {
  expect(agentMergeBlocker({ ...eligible, listedFileCount: 1 })).toMatch(
    /cannot all be checked/,
  );
  expect(
    agentMergeBlocker({
      ...eligible,
      listedFileCount: 3000,
      changedFileCount: 3000,
    }),
  ).toMatch(/cannot all be checked/);
});

test("revokes only what this workflow set, never a person's queue entry or auto-merge", () => {
  function by(login) {
    return {
      isInMergeQueue: true,
      autoMergeRequest: null,
      mergeQueueEntry: { enqueuer: { login } },
    };
  }
  expect(setByThisWorkflow(by("github-actions"), "aios-agent-merge")).toBe(
    true,
  );
  expect(setByThisWorkflow(by("davidcastelnuovo"), "aios-agent-merge")).toBe(
    false,
  );
  expect(
    setByThisWorkflow(
      {
        isInMergeQueue: false,
        autoMergeRequest: { enabledBy: { login: "github-actions" } },
        mergeQueueEntry: null,
      },
      "aios-agent-merge",
    ),
  ).toBe(true);
  expect(setByThisWorkflow(by("aios-agent-merge"), "aios-agent-merge")).toBe(
    true,
  );
  expect(
    setByThisWorkflow(
      {
        isInMergeQueue: false,
        autoMergeRequest: null,
        mergeQueueEntry: null,
      },
      "aios-agent-merge",
    ),
  ).toBe(false);
});
