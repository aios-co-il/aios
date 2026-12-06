// Runs in `.github/workflows/agent-merge.yml` on a pull_request_target event.
// Turns auto-merge on for a labelled PR to develop that qualifies (the merge queue takes it
// once required checks pass), and takes it out of the queue and auto-merge when the label
// goes or the PR stops qualifying. Decisions use the PR as it is now, not the event copy.
import { readFileSync } from "node:fs";
import { gitHubClient } from "./agent-merge-api.ts";
import { AGENT_MERGE_LABEL, agentMergeBlocker } from "./agent-merge.ts";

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

interface PullRequestEvent {
  pull_request: { number: number; base: { repo: { full_name: string } } };
}

interface MergeState {
  isInMergeQueue: boolean;
  autoMergeRequest: { enabledAt: string } | null;
}

const token = process.env.GITHUB_TOKEN;
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!token || !eventPath) {
  console.log("::error::GITHUB_TOKEN and GITHUB_EVENT_PATH are required");
  process.exit(1);
}

const event = JSON.parse(readFileSync(eventPath, "utf8")) as PullRequestEvent;
const repo = event.pull_request.base.repo.full_name;
const number = event.pull_request.number;
const [owner, name] = repo.split("/");

const { github, graphql } = gitHubClient(token);

function currentPullRequest(): Promise<PullRequest> {
  return github(`/repos/${repo}/pulls/${number}`) as Promise<PullRequest>;
}

async function mergeState(): Promise<MergeState> {
  const data = await graphql<{ repository: { pullRequest: MergeState } }>(
    "query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { isInMergeQueue autoMergeRequest { enabledAt } } } }",
    { owner, name, number },
  );
  return data.repository.pullRequest;
}

// Takes the PR out of the merge queue if it is there, else cancels a pending auto-merge.
async function revoke(pr: PullRequest): Promise<void> {
  const state = await mergeState();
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

async function main(): Promise<void> {
  const pr = await currentPullRequest();
  const labelled = pr.labels.some((label) => label.name === AGENT_MERGE_LABEL);

  if (!labelled || pr.state !== "open") {
    await revoke(pr);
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
    await revoke(pr);
    await github(
      `/repos/${repo}/issues/${number}/labels/${AGENT_MERGE_LABEL}`,
      {
        method: "DELETE",
      },
    );
    console.log(
      `::error::#${number} ${blocker}; removed ${AGENT_MERGE_LABEL}, a human merges it`,
    );
    process.exit(1);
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

main().catch((error: unknown) => {
  console.log(
    `::error::${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
