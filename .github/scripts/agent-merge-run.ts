// Runs in `agent-merge.yml` for each open PR at the commit `agent-merge-request.yml` saw: turns
// auto-merge on for a labelled, qualifying PR and revokes it otherwise, from the PR's current state.
import { readFileSync } from "node:fs";
import { gitHubClient } from "./agent-merge-api.ts";
import {
  AGENT_MERGE_LABEL,
  type MergeState,
  agentMergeBlocker,
  setByThisWorkflow,
} from "./agent-merge.ts";

interface PullRequest {
  number: number;
  node_id: string;
  draft: boolean;
  state: string;
  changed_files: number;
  labels: Array<{ name: string }>;
  base: { ref: string; repo: { full_name: string } };
  head: { sha: string; repo: { full_name: string } | null };
}

interface WorkflowRunEvent {
  repository: { full_name: string };
  workflow_run: { head_sha: string };
}

const token = process.env.GITHUB_TOKEN;
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!token || !eventPath) {
  console.log("::error::GITHUB_TOKEN and GITHUB_EVENT_PATH are required");
  process.exit(1);
}

const event = JSON.parse(readFileSync(eventPath, "utf8")) as WorkflowRunEvent;
const repo = event.repository.full_name;
const [owner, name] = repo.split("/");
let number = 0;

const { github, graphql } = gitHubClient(token);

function currentPullRequest(): Promise<PullRequest> {
  return github(`/repos/${repo}/pulls/${number}`) as Promise<PullRequest>;
}

async function mergeState(): Promise<MergeState> {
  const data = await graphql<{ repository: { pullRequest: MergeState } }>(
    "query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { isInMergeQueue autoMergeRequest { enabledBy { login } } mergeQueueEntry { enqueuer { login } } } } }",
    { owner, name, number },
  );
  return data.repository.pullRequest;
}

// Takes the PR out of the merge queue if it is there, else cancels a pending auto-merge.
// With onlyOurs, leaves alone a PR a person queued or set to auto-merge.
async function revoke(pr: PullRequest, onlyOurs: boolean): Promise<void> {
  const state = await mergeState();
  if (onlyOurs && !setByThisWorkflow(state)) {
    return;
  }
  if (state.isInMergeQueue) {
    await graphql(
      "mutation($id: ID!) { dequeuePullRequest(input: { id: $id }) { clientMutationId } }",
      { id: pr.node_id },
    );
    console.log(`#${number} taken out of the merge queue`);
  } else if (state.autoMergeRequest) {
    await graphql(
      "mutation($id: ID!) { disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId } }",
      { id: pr.node_id },
    );
    console.log(`#${number} auto-merge turned off`);
  }
}

async function changedFiles(): Promise<{
  files: Array<string>;
  entries: number;
}> {
  const files: Array<string> = [];
  let entries = 0;
  for (let page = 1; ; page++) {
    const batch = (await github(
      `/repos/${repo}/pulls/${number}/files?per_page=100&page=${page}`,
    )) as Array<{ filename: string; previous_filename?: string }>;
    entries += batch.length;
    for (const file of batch) {
      files.push(file.filename);
      if (file.previous_filename) {
        files.push(file.previous_filename);
      }
    }
    if (batch.length < 100) {
      return { files, entries };
    }
  }
}

async function decide(): Promise<void> {
  const pr = await currentPullRequest();
  const labelled = pr.labels.some((label) => label.name === AGENT_MERGE_LABEL);

  if (!labelled || pr.state !== "open") {
    await revoke(pr, true);
    return;
  }

  const { files, entries } = await changedFiles();
  const blocker = agentMergeBlocker({
    baseRef: pr.base.ref,
    baseRepo: repo,
    headRepo: pr.head.repo?.full_name ?? null,
    draft: pr.draft,
    listedFileCount: entries,
    changedFileCount: pr.changed_files,
    files,
  });

  if (blocker) {
    await revoke(pr, false);
    await github(
      `/repos/${repo}/issues/${number}/labels/${AGENT_MERGE_LABEL}`,
      {
        method: "DELETE",
      },
    );
    console.log(
      `::error::#${number} ${blocker}; removed ${AGENT_MERGE_LABEL}, a human merges it`,
    );
    process.exitCode = 1;
    return;
  }

  // A push or retarget during the scan gets its own run; this one only approves what it checked.
  const after = await currentPullRequest();
  if (after.head.sha !== pr.head.sha || after.base.ref !== pr.base.ref) {
    console.log(
      `#${number} changed during the check; the run for that change decides`,
    );
    return;
  }

  const state = await mergeState();
  if (state.isInMergeQueue || state.autoMergeRequest) {
    console.log(`#${number} still qualifies; it stays queued for merge`);
    return;
  }
  await graphql(
    "mutation($id: ID!, $head: GitObjectID!) { enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH, expectedHeadOid: $head }) { clientMutationId } }",
    { id: pr.node_id, head: pr.head.sha },
  );
  console.log(
    `#${number} qualifies; auto-merge on, the merge queue takes it when checks pass`,
  );
}

// The open PRs whose head is the commit the request run saw; usually exactly one.
async function main(): Promise<void> {
  const prs = (await github(
    `/repos/${repo}/commits/${event.workflow_run.head_sha}/pulls`,
  )) as Array<{ number: number; state: string }>;
  for (const pr of prs.filter((candidate) => candidate.state === "open")) {
    number = pr.number;
    await decide();
  }
}

main().catch((error: unknown) => {
  console.log(
    `::error::${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
