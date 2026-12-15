// Minimal GitHub REST and GraphQL client for `agent-merge-run.ts`; every non-2xx answer
// and GraphQL error throws, so the workflow run fails loudly.

export function gitHubClient(token: string) {
  async function github(
    path: string,
    init: RequestInit = {},
  ): Promise<unknown> {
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

  async function graphql<T>(
    query: string,
    variables: Record<string, unknown>,
  ): Promise<T> {
    const body = (await github("/graphql", {
      method: "POST",
      body: JSON.stringify({ query, variables }),
    })) as { data: T; errors?: Array<{ message: string }> };
    if (body.errors?.length) {
      throw new Error(body.errors.map((error) => error.message).join("; "));
    }
    return body.data;
  }

  return { github, graphql };
}

type GitHub = ReturnType<typeof gitHubClient>["github"];

// Every file a PR touches, with both names of a rename; entries counts the API's listed files.
export async function changedFiles(
  github: GitHub,
  repo: string,
  number: number,
): Promise<{ files: Array<string>; entries: number }> {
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
