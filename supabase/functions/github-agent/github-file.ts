// Best-effort read of one file of the AIOS repo, for error analysis.

import { getRepoSlug } from "../_shared/github-repo.ts";
import { GITHUB_API } from "./config.ts";

export async function readGithubFile(
  token: string,
  filePath: string,
): Promise<string> {
  // Resolved outside the try so a missing GITHUB_REPO surfaces to the handler;
  // only the file fetch is best-effort.
  const repo = getRepoSlug();
  try {
    const resp = await fetch(
      `${GITHUB_API}/repos/${repo}/contents/${filePath}`,
      {
        headers: {
          Authorization: `token ${token}`,
          Accept: "application/vnd.github.v3+json",
        },
      },
    );
    if (!resp.ok) {
      return "";
    }
    const data = await resp.json();
    return atob(data.content);
  } catch {
    return "";
  }
}
