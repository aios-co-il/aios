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

// GitHub lists at most this many files of a PR; a longer list may be cut short.
export const PR_FILE_LIST_CAP = 3000;

export interface AgentMergeCandidate {
  baseRef: string;
  baseRepo: string;
  headRepo: string | null;
  draft: boolean;
  // Entries the files API returned, and the PR's own count; a gap means paths were missed.
  listedFileCount: number;
  changedFileCount: number;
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
  if (
    pr.changedFileCount >= PR_FILE_LIST_CAP ||
    pr.listedFileCount !== pr.changedFileCount
  ) {
    return `lists ${pr.listedFileCount} of ${pr.changedFileCount} changed files, so its paths cannot all be checked`;
  }
  const blocked = blockedFiles(pr.files);
  if (blocked.length > 0) {
    return `changes agent rules or workflows: ${blocked.join(", ")}`;
  }
  return null;
}

export interface MergeState {
  isInMergeQueue: boolean;
  autoMergeRequest: { enabledBy: { login: string } | null } | null;
  mergeQueueEntry: { enqueuer: { login: string } | null } | null;
}

// The login GitHub shows for a workflow's GITHUB_TOKEN.
const WORKFLOW_LOGIN = "github-actions";

// True when this workflow, not a person, queued the PR or turned its auto-merge on.
export function setByThisWorkflow(state: MergeState): boolean {
  return (
    state.autoMergeRequest?.enabledBy?.login === WORKFLOW_LOGIN ||
    state.mergeQueueEntry?.enqueuer?.login === WORKFLOW_LOGIN
  );
}
