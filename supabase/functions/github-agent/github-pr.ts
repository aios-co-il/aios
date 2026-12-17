// Opens the auto-fix pull request on GitHub: reads the file's SHA, branches
// from main, commits the new code and opens the PR.

import { GITHUB_API } from "./config.ts";
import { z } from "npm:zod@3.25.76";

/** Open the approved fix using the existing GitHub request sequence. */
export async function openFixPullRequest(
  githubToken: string,
  owner: string,
  repoName: string,
  file_path: string,
  new_code: string,
  approval: { title: string; description: string | null },
) {
  // 1. Get current file SHA
  const fileResp = await fetch(
    `${GITHUB_API}/repos/${owner}/${repoName}/contents/${file_path}`,
    {
      headers: {
        Authorization: `token ${githubToken}`,
        Accept: "application/vnd.github.v3+json",
      },
    },
  );

  if (!fileResp.ok) {
    throw new Error(`Failed to read file: ${fileResp.status}`);
  }
  const fileData = await fileResp.json();

  // 2. Create a new branch
  const branchName = `auto-fix/${Date.now()}`;
  const mainRef = await fetch(
    `${GITHUB_API}/repos/${owner}/${repoName}/git/ref/heads/main`,
    {
      headers: {
        Authorization: `token ${githubToken}`,
        Accept: "application/vnd.github.v3+json",
      },
    },
  );
  const mainData = await mainRef.json();

  await fetch(`${GITHUB_API}/repos/${owner}/${repoName}/git/refs`, {
    method: "POST",
    headers: {
      Authorization: `token ${githubToken}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({
      ref: `refs/heads/${branchName}`,
      sha: mainData.object.sha,
    }),
  });

  // 3. Update file on new branch
  const encodedContent = btoa(unescape(encodeURIComponent(new_code)));
  await fetch(
    `${GITHUB_API}/repos/${owner}/${repoName}/contents/${file_path}`,
    {
      method: "PUT",
      headers: {
        Authorization: `token ${githubToken}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github.v3+json",
      },
      body: JSON.stringify({
        message: `Auto-fix: ${approval.title}`,
        content: encodedContent,
        sha: fileData.sha,
        branch: branchName,
      }),
    },
  );

  // 4. Create PR
  const prResp = await fetch(`${GITHUB_API}/repos/${owner}/${repoName}/pulls`, {
    method: "POST",
    headers: {
      Authorization: `token ${githubToken}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({
      title: `🤖 Auto-fix: ${approval.title}`,
      body: `## תיקון אוטומטי\n\n${approval.description}\n\n---\n*נוצר אוטומטית על ידי סוכן AIOS*`,
      head: branchName,
      base: "main",
    }),
  });

  const rawResult: unknown = await prResp.json();
  const prData = pullRequestReply.parse(rawResult);

  return { prData, branchName };
}

const pullRequestReply = z
  .object({
    html_url: z.string().optional().catch(undefined),
    number: z.number().optional().catch(undefined),
  })
  .catch({});
