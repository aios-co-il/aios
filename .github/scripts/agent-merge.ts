// Which pull requests the agent-merge workflow may hand to develop's merge queue.
// The workflow (`.github/workflows/agent-merge.yml`) calls `agentMergeBlocker` and
// turns on auto-merge only when it returns null; the merge queue then reruns CI.

export const AGENT_MERGE_LABEL = "agent-merge";

export const AGENT_MERGE_BASE = "develop";

// Paths that hold the rules agents follow and the workflows that enforce them,
// so an agent cannot merge a change to its own rules.
export const AGENT_MERGE_BLOCKED_PATHS = [
  ".github/",
  ".claude/",
  ".cursor/",
  "docs/agents/",
  "AGENTS.md",
  "CLAUDE.md",
  "CODING_STANDARDS.md",
];

export interface AgentMergeCandidate {
  baseRef: string;
  baseRepo: string;
  headRepo: string | null;
  draft: boolean;
  files: Array<string>;
}

export function blockedFiles(files: Array<string>): Array<string> {
  return files.filter((file) =>
    AGENT_MERGE_BLOCKED_PATHS.some((path) =>
      path.endsWith("/") ? file.startsWith(path) : file === path,
    ),
  );
}

export function agentMergeBlocker(pr: AgentMergeCandidate): string | null {
  if (pr.baseRef !== AGENT_MERGE_BASE) {
    return `targets ${pr.baseRef}, not ${AGENT_MERGE_BASE}`;
  }
  if (pr.headRepo !== pr.baseRepo) {
    return "comes from a fork";
  }
  if (pr.draft) {
    return "is a draft";
  }
  const blocked = blockedFiles(pr.files);
  if (blocked.length > 0) {
    return `changes agent rules or workflows: ${blocked.join(", ")}`;
  }
  return null;
}
