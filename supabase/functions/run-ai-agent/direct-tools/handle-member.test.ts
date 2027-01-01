import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeTool } from "../tool-execution/execute.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { NO_CLIENT } from "../tool-execution/tenant-guard.ts";
import { BYO_OWN_PHONE_TOOLS } from "../../_shared/claude-byo/own-phone-tools.ts";
import { BYO_READ_TOOLS } from "../../_shared/claude-byo/read-tools.ts";
import { handleDirectTool } from "./handle.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const CLIENT = "33333333-3333-4333-8333-333333333333";
const OTHER_CLIENT = "44444444-4444-4444-8444-444444444444";
const ORG_LINE = "77777777-7777-4777-8777-777777777777";
const OTHER_LINE = "88888888-8888-4888-8888-888888888888";

/** An inbound message with no client, lead or group, on a line the member may read. */
const PRIVATE_CHAT = {
  client_id: null,
  lead_id: null,
  group_id: null,
  provider: "green_api",
  connection_user_id: ORG_LINE,
  sender_phone: "972500000001",
  message_text: "private",
};

/**
 * Runs a direct call by a member with `role` through the real tool executor.
 * The database answers with `tables` whatever the filters, so a row that is
 * missing from the answer was dropped by the code, not by the fake.
 */
async function call(
  role: string | null,
  direct: Record<string, unknown>,
  caller = "claude-byo",
  tables: Record<string, unknown> = {},
) {
  const rows: Record<string, unknown> = {
    ai_agents: [{ id: "agent", is_carmen: true, active: true }],
    user_roles: role ? [{ role }] : [],
    profiles: { campaigner_id: CAMPAIGNER, sales_person_id: null },
    campaigners: null,
    client_team: [{ client_id: CLIENT }],
    ...tables,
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
  function wasRead(table: string) {
    return calls.some((request) =>
      new URL(request.url).pathname.endsWith(`/${table}`),
    );
  }
  return { response, body: await response.json(), filterOf, wasRead };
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

  it("offers a member the read tools and their own phone, and refuses any other", async () => {
    const listed = await call("campaigner", { action: "list" });
    const names = listed.body.tools.map((tool: { name: string }) => tool.name);
    const write = await call("campaigner", {
      action: "call",
      name: "update_lead_status",
      args: {},
    });

    assertEquals(
      names.toSorted(),
      [...BYO_READ_TOOLS, ...BYO_OWN_PHONE_TOOLS].toSorted(),
    );
    assertEquals(write.response.status, 403);
  });

  for (const role of ["campaigner", "sales_person", "seo", "team_manager"]) {
    it(`never returns another person's private chat to a ${role}`, async () => {
      const { body, wasRead } = await call(
        role,
        { action: "call", name: "get_recent_inbound_messages", args: {} },
        "claude-byo",
        {
          chat_allowed_connection_user_ids: [USER, ORG_LINE],
          chat_messages: [
            { ...PRIVATE_CHAT, id: "private-on-org-line" },
            {
              ...PRIVATE_CHAT,
              id: "private-on-other-line",
              connection_user_id: OTHER_LINE,
            },
            {
              ...PRIVATE_CHAT,
              id: "private-with-carmen",
              provider: "manus_wa",
            },
            { ...PRIVATE_CHAT, id: "other-client", client_id: OTHER_CLIENT },
            { ...PRIVATE_CHAT, id: "own-client", client_id: CLIENT },
          ],
        },
      );

      assertEquals(wasRead("chat_messages"), true);
      assertEquals(
        body.result.messages.map((message: { id: string }) => message.id),
        ["own-client"],
      );
    });
  }

  for (const entity_type of [
    "agency",
    "client",
    "campaigner",
    "sales_person",
    "lead",
  ]) {
    it(`reads no chat when a member searches for a ${entity_type}`, async () => {
      const { body, wasRead } = await call("campaigner", {
        action: "call",
        name: "search_entities",
        args: { entity_type, search_term: "a", all_scopes: true },
      });

      assertEquals(body.result.count, 0);
      assertEquals(wasRead("chat_messages"), false);
    });
  }

  it("gives a member with no role no tool, even with a campaigner row", async () => {
    const listed = await call(null, { action: "list" });

    assertEquals(listed.body.tools, []);
    for (const name of [...BYO_READ_TOOLS, ...BYO_OWN_PHONE_TOOLS]) {
      const { response, wasRead } = await call(null, {
        action: "call",
        name,
        args: { entity_type: "campaigner", search_term: "a" },
      });
      assertEquals(response.status, 403);
      for (const table of ["clients", "leads", "tasks", "chat_messages"]) {
        assertEquals(wasRead(table), false);
      }
    }
  });

  it("leaves the tools of other direct callers as they were", async () => {
    const { body } = await call("campaigner", { action: "list" }, "cursor");
    const names = body.tools.map((tool: { name: string }) => tool.name);

    assertEquals(names.includes("update_lead_status"), true);
  });
});
