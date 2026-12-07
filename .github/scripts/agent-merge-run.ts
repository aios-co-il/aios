// Runs in `agent-merge.yml` for each open PR at the commit `agent-merge-request.yml` saw: turns
// auto-merge on for a labelled, qualifying PR and revokes it otherwise, from the PR's current state.
import { readFileSync } from "node:fs";
import { changedFiles, gitHubClient } from "./agent-merge-api.ts";
import {
  AGENT_MERGE_LABEL,
  LEGACY_WORKFLOW_LOGIN,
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

// GITHUB_TOKEN is the agent-merge App's installation token: auto-merge turned on with the
// workflow's own token never enters the merge queue, nor would its queue entries start CI.
const token = process.env.GITHUB_TOKEN;
const appLogin = process.env.AGENT_MERGE_APP_LOGIN ?? "";
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!token || !appLogin || !eventPath) {
  console.log(
    "::error::GITHUB_TOKEN, AGENT_MERGE_APP_LOGIN and GITHUB_EVENT_PATH are required",
  );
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
  await cancel(pr, onlyOurs, await mergeState());
}

async function cancel(
  pr: PullRequest,
  onlyOurs: boolean,
  state: MergeState,
): Promise<void> {
  if (onlyOurs && !setByThisWorkflow(state, appLogin)) {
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

async function decide(): Promise<void> {
  const pr = await currentPullRequest();
  const labelled = pr.labels.some((label) => label.name === AGENT_MERGE_LABEL);

  if (!labelled || pr.state !== "open") {
    await revoke(pr, true);
    return;
  }

  const { files, entries } = await changedFiles(github, repo, number);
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
  // Auto-merge the workflow's own token set waits forever, so it is set again as the App.
  const stuck =
    !state.isInMergeQueue &&
    state.autoMergeRequest?.enabledBy?.login === LEGACY_WORKFLOW_LOGIN;
  if (stuck) {
    await cancel(pr, true, state);
  } else if (state.isInMergeQueue || state.autoMergeRequest) {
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
