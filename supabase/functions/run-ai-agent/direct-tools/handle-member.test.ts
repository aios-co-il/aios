import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeTool } from "../tool-execution/execute.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { NO_CLIENT } from "../tool-execution/tenant-guard.ts";
import { handleDirectTool } from "./handle.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const CLIENT = "33333333-3333-4333-8333-333333333333";

/** Runs a direct call by a member with `role` through the real tool executor. */
async function call(
  role: string,
  direct: Record<string, unknown>,
  caller = "claude-byo",
) {
  const rows: Record<string, unknown> = {
    ai_agents: [{ id: "agent", is_carmen: true, active: true }],
    user_roles: [{ role }],
    profiles: { campaigner_id: CAMPAIGNER, sales_person_id: null },
    campaigners: null,
    client_team: [{ client_id: CLIENT }],
  };
  const { context, calls } = executorClient(
    [],
    200,
    {},
    undefined,
    (url: URL) => rows[url.pathname.split("/").at(-1) ?? ""] ?? [],
  );
  const response = await handleDirectTool(
    {
      tenant_id: crypto.randomUUID(),
      user_id: USER,
      direct_tool: { ...direct, caller },
    } as Parameters<typeof handleDirectTool>[0],
    context.supabase,
    { executeTool },
  );
  function filterOf(table: string) {
    return calls
      .map((request) => new URL(request.url))
      .filter((url) => url.pathname.endsWith(`/${table}`))
      .map((url) => url.searchParams.getAll("or").join(" "))
      .at(-1);
  }
  return { response, body: await response.json(), filterOf };
}

describe("a member's own Claude", () => {
  it("reads no lead for a campaigner, as on the leads screen", async () => {
    const { filterOf } = await call("campaigner", {
      action: "call",
      name: "list_leads",
      args: { include_not_relevant: true },
    });

    assertEquals(filterOf("leads"), `(id.in.(${NO_CLIENT}))`);
  });

  it("keeps a campaigner to their clients even when the tool asks for all", async () => {
    const { filterOf } = await call("campaigner", {
      action: "call",
      name: "list_clients",
      args: { all_scopes: true },
    });

    assertEquals(filterOf("clients")?.includes(`(id.in.(${CLIENT}))`), true);
  });

  it("does not narrow an owner", async () => {
    const { filterOf } = await call("owner", {
      action: "call",
      name: "list_leads",
      args: { include_not_relevant: true },
    });

    assertEquals(filterOf("leads"), "");
  });

  it("offers a member read tools only and refuses any other", async () => {
    const listed = await call("campaigner", { action: "list" });
    const names = listed.body.tools.map((tool: { name: string }) => tool.name);
    const write = await call("campaigner", {
      action: "call",
      name: "update_lead_status",
      args: {},
    });

    assertEquals(names.includes("list_clients"), true);
    assertEquals(names.includes("update_lead_status"), false);
    assertEquals(write.response.status, 403);
  });

  it("leaves the tools of other direct callers as they were", async () => {
    const { body } = await call("campaigner", { action: "list" }, "cursor");
    const names = body.tools.map((tool: { name: string }) => tool.name);

    assertEquals(names.includes("update_lead_status"), true);
  });
});
