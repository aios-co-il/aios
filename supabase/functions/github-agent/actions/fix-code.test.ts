import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { handle } from "../handler.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";

Deno.test("invalid approved code cannot reach GitHub writes", async () => {
  const time = new FakeTime();
  let proposed: unknown;
  let repository: unknown = "acme/app";
  let githubCalls = 0;

  await withRuntime(
    {
      env: {
        OPENAI_API_KEY: "test-api-key",
        SUPABASE_URL: "https://github-test.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
      },
      fetch: (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        if (url.pathname === "/rest/v1/rpc/github_agent_token") {
          return Promise.resolve(Response.json("test-github-token"));
        }
        if (url.pathname === "/rest/v1/agent_approval_queue") {
          assertEquals(url.searchParams.get("tenant_id"), "eq.tenant");
          assertEquals(url.searchParams.get("status"), "eq.approved");
          return Promise.resolve(
            Response.json({
              id: "approval",
              title: "approved change",
              description: null,
              proposed_changes: proposed,
            }),
          );
        }
        if (url.pathname === "/rest/v1/agent_credentials") {
          return Promise.resolve(
            Response.json({ metadata: { repo: repository } }),
          );
        }

        githubCalls++;
        return Promise.reject(new Error("Unexpected GitHub operation"));
      },
    },
    async () => {
      for (const scenario of [
        {
          fix: { file_path: 42, new_code: "valid code" },
          repo: "acme/app",
          error: "Missing fix details",
        },
        {
          fix: { file_path: "file.ts", new_code: { code: "invalid" } },
          repo: "acme/app",
          error: "Missing fix details",
        },
        {
          fix: { file_path: "file.ts", new_code: "valid code" },
          repo: 42,
          error: "Invalid repository configuration",
        },
      ]) {
        proposed = scenario.fix;
        repository = scenario.repo;
        const response = await handle(
          new Request("https://github-test.invalid", {
            method: "POST",
            headers: { Authorization: "Bearer test-service-key" },
            body: JSON.stringify({
              action: "fix_code",
              tenant_id: "tenant",
              approval_id: "approval",
            }),
          }),
        );

        assertEquals(response.status, 500);
        assertEquals(await response.json(), { error: scenario.error });
      }

      assertEquals(githubCalls, 0);
    },
  ).finally(() => time.restore());
});
