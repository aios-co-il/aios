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
