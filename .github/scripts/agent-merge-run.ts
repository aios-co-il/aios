// Runs in `.github/workflows/agent-merge.yml` on a pull_request_target event.
// Turns develop's auto-merge on for a labelled, eligible PR (the merge queue takes it
// once required checks pass), and off when the label goes or the PR stops qualifying.
import { readFileSync } from "node:fs";
import { AGENT_MERGE_LABEL, agentMergeBlocker } from "./agent-merge.ts";

interface PullRequestEvent {
  action: string;
  label?: { name: string };
  pull_request: {
    number: number;
    node_id: string;
    draft: boolean;
    auto_merge: unknown;
    labels: Array<{ name: string }>;
    base: { ref: string; repo: { full_name: string } };
    head: { repo: { full_name: string } | null };
  };
}

const token = process.env.GITHUB_TOKEN;
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!token || !eventPath) {
  console.log("::error::GITHUB_TOKEN and GITHUB_EVENT_PATH are required");
  process.exit(1);
}

const event = JSON.parse(readFileSync(eventPath, "utf8")) as PullRequestEvent;
const pr = event.pull_request;
const repo = pr.base.repo.full_name;

async function github(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
    },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      `${init.method ?? "GET"} ${path}: ${response.status} ${JSON.stringify(body)}`,
    );
  }
  return body;
}

async function graphql(query: string): Promise<void> {
  const body = (await github("/graphql", {
    method: "POST",
    body: JSON.stringify({ query, variables: { id: pr.node_id } }),
  })) as { errors?: Array<{ message: string }> };
  if (body.errors?.length) {
    throw new Error(body.errors.map((error) => error.message).join("; "));
  }
}

function enableAutoMerge(): Promise<void> {
  return graphql(
    "mutation($id: ID!) { enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH }) { clientMutationId } }",
  );
}

function disableAutoMerge(): Promise<void> {
  return graphql(
    "mutation($id: ID!) { disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId } }",
  );
}

async function changedFiles(): Promise<Array<string>> {
  const files: Array<string> = [];
  for (let page = 1; ; page++) {
    const batch = (await github(
      `/repos/${repo}/pulls/${pr.number}/files?per_page=100&page=${page}`,
    )) as Array<{ filename: string; previous_filename?: string }>;
    for (const file of batch) {
      files.push(file.filename);
      if (file.previous_filename) {
        files.push(file.previous_filename);
      }
    }
    if (batch.length < 100) {
      return files;
    }
  }
}

async function main(): Promise<void> {
  const labelled = pr.labels.some((label) => label.name === AGENT_MERGE_LABEL);

  if (!labelled) {
    if (
      event.action === "unlabeled" &&
      event.label?.name === AGENT_MERGE_LABEL &&
      pr.auto_merge
    ) {
      await disableAutoMerge();
      console.log(`Label removed: auto-merge turned off for #${pr.number}`);
    }
    return;
  }

  const blocker = agentMergeBlocker({
    baseRef: pr.base.ref,
    baseRepo: repo,
    headRepo: pr.head.repo?.full_name ?? null,
    draft: pr.draft,
    files: await changedFiles(),
  });

  if (blocker) {
    if (pr.auto_merge) {
      await disableAutoMerge();
    }
    await github(
      `/repos/${repo}/issues/${pr.number}/labels/${AGENT_MERGE_LABEL}`,
      {
        method: "DELETE",
      },
    );
    console.log(
      `::error::#${pr.number} ${blocker}; removed ${AGENT_MERGE_LABEL}, a human merges it`,
    );
    process.exit(1);
  }

  if (pr.auto_merge) {
    console.log(`#${pr.number} still qualifies; auto-merge stays on`);
    return;
  }
  await enableAutoMerge();
  console.log(
    `#${pr.number} qualifies; auto-merge on, the merge queue takes it when checks pass`,
  );
}

main().catch((error: unknown) => {
  console.log(
    `::error::${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
