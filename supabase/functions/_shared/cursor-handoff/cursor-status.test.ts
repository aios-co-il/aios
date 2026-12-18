import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import {
  classifyTerminalStatus,
  fetchCursorAgentStatus,
} from "./cursor-status.ts";

Deno.test("cursor-status: combines agent details with latest run", async () => {
  async function fakeFetch(_key: string, url: string): Promise<Response> {
    if (url.endsWith("/runs")) {
      return new Response(
        JSON.stringify({
          runs: [
            {
              id: "run-old",
              status: "FINISHED",
              createdAt: "2026-12-15T10:00:00Z",
              summary: "Older run",
            },
            {
              id: "run-new",
              status: "FINISHED",
              createdAt: "2026-12-15T10:30:00Z",
              summary: "Opened PR #2300",
              target: {
                branchName: "cursor/cursor-two-way-pipe",
                prUrl: "https://github.com/aios-co-il/aios/pull/2300",
              },
            },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        id: "bc-123",
        status: "RUNNING",
        url: "https://cursor.com/agents/bc-123",
      }),
      { status: 200 },
    );
  }

  const result = await fetchCursorAgentStatus("key", "bc-123", fakeFetch);

  assertEquals(result, {
    status: "FINISHED",
    runId: "run-new",
    branch: "cursor/cursor-two-way-pipe",
    prUrl: "https://github.com/aios-co-il/aios/pull/2300",
    summary: "Opened PR #2300",
    url: "https://cursor.com/agents/bc-123",
  });
});

Deno.test(
  "cursor-status: falls back to agent payload when /runs returns 404",
  async () => {
    async function fakeFetch(_key: string, url: string): Promise<Response> {
      if (url.endsWith("/runs")) {
        return new Response("Not Found", { status: 404 });
      }
      return new Response(
        JSON.stringify({
          id: "bc-456",
          status: "ERROR",
          branchName: "cursor/fix-x",
          summary: "Build failed",
        }),
        { status: 200 },
      );
    }

    const result = await fetchCursorAgentStatus("key", "bc-456", fakeFetch);

    assertEquals(result.status, "ERROR");
    assertEquals(result.runId, null);
    assertEquals(result.branch, "cursor/fix-x");
    assertEquals(result.summary, "Build failed");
    assertEquals(result.url, "https://cursor.com/agents/bc-456");
  },
);

Deno.test("cursor-status: throws on non-OK agent status response", async () => {
  async function fakeFetch(): Promise<Response> {
    return new Response(
      JSON.stringify({ error: { message: "Agent not found" } }),
      { status: 404 },
    );
  }

  await assertRejects(
    () => fetchCursorAgentStatus("key", "bc-missing", fakeFetch),
    Error,
    "Agent not found",
  );
});

Deno.test(
  "classifyTerminalStatus: classifies terminal vs running states",
  () => {
    assertEquals(classifyTerminalStatus("FINISHED"), "finished");
    assertEquals(classifyTerminalStatus("completed"), "finished");
    assertEquals(classifyTerminalStatus("ERROR"), "error");
    assertEquals(classifyTerminalStatus("FAILED"), "error");
    assertEquals(classifyTerminalStatus("RUNNING"), null);
    assertEquals(classifyTerminalStatus("CREATING"), null);
  },
);
