import { queryState } from "./agentQueryIds.fixtures";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT,
  FORBIDDEN_AGENT_MCP_CONNECTION_COLUMNS,
} from "@/lib/agentMcpConnectionsClientSelect";
import { withTestQuery } from "@/test/withTestQuery";
import { McpConnectionsTab } from "./McpConnectionsTab";

describe("McpConnectionsTab tenant query", () => {
  it("shows connections fetched for the current tenant and agent", async () => {
    queryState.fetch.mockResolvedValue(
      Response.json([
        {
          id: "connection-a",
          name: "Tenant connection",
          url: "https://mcp.example.com",
          state: "ready",
        },
      ]),
    );
    render(withTestQuery(<McpConnectionsTab agent={{ id: "agent-a" }} />));
    expect(await screen.findByText("Tenant connection")).toBeVisible();
    const request = queryState.requests[0];
    const url = new URL(request.url);
    expect(url.pathname).toBe("/rest/v1/agent_mcp_connections");
    expect(url.searchParams.get("tenant_id")).toBe("eq.tenant-a");
    expect(url.searchParams.get("or")).toBe(
      "(agent_id.eq.agent-a,agent_id.is.null)",
    );
    expect(url.searchParams.get("order")).toBe("created_at.desc");
    const select = url.searchParams.get("select") ?? "";
    expect(select.replace(/\s/g, "")).toBe(
      AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT.replace(/\s/g, ""),
    );
    for (const col of FORBIDDEN_AGENT_MCP_CONNECTION_COLUMNS) {
      expect(select).not.toContain(col);
    }
  });
});

const readyConnection = {
  id: "connection-a",
  name: "Cursor",
  url: "https://abc.supabase.co/functions/v1/cursor-mcp",
  state: "ready",
  last_error: null,
  available_tools: [{ name: "run_task" }, { name: "get_status" }],
};

/** Answer reads with `rows` and edge calls with `fnBody`. */
function serve(rows: Array<object>, fnBody: object) {
  queryState.fetch.mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return url.pathname.startsWith("/functions/")
      ? Response.json(fnBody)
      : Response.json(rows);
  });
}

/** The recorded requests to one path, with their bodies. */
async function requestsTo(path: string) {
  const matches = queryState.requests.filter(
    (r) => new URL(r.url).pathname === path,
  );
  return Promise.all(
    matches.map(async (r) => ({
      method: r.method,
      search: new URL(r.url).search,
      body: r.method === "GET" ? null : await r.clone().text(),
    })),
  );
}

describe("McpConnectionsTab writes", () => {
  it("connects a preset server for the current tenant and agent", async () => {
    const user = userEvent.setup();
    serve([], { tools: [{ name: "a" }] });
    render(withTestQuery(<McpConnectionsTab agent={{ id: "agent-a" }} />));

    await user.click(await screen.findByRole("button", { name: /חיבור חדש/ }));
    await user.click(screen.getByRole("button", { name: /הוסף את Claude/ }));
    const bearer = document.querySelector(
      'input[type="password"]',
    ) as HTMLInputElement;
    await user.type(bearer, "secret");
    await user.click(screen.getByRole("button", { name: "התחבר" }));

    await waitFor(async () =>
      expect(await requestsTo("/functions/v1/mcp-connect")).toHaveLength(1),
    );
    const [call] = await requestsTo("/functions/v1/mcp-connect");
    const body = JSON.parse(call.body ?? "{}");
    expect(body).toMatchObject({
      tenant_id: "tenant-a",
      agent_id: "agent-a",
      name: "Claude",
      bearer_token: "secret",
    });
    expect(body.url).toMatch(/\/functions\/v1\/claude-mcp$/);
  });

  it("shows tools, resyncs a function server and disconnects by id", async () => {
    const user = userEvent.setup();
    serve([readyConnection], { state: "ready", tools: [] });
    render(withTestQuery(<McpConnectionsTab agent={{ id: "agent-a" }} />));

    expect(await screen.findByText("run_task")).toBeVisible();
    expect(screen.getByText("get_status")).toBeVisible();
    await user.click(screen.getByTitle("סנכרן bearer מסודות Edge"));
    await waitFor(async () =>
      expect(await requestsTo("/functions/v1/mcp-connect")).toHaveLength(1),
    );
    const [resync] = await requestsTo("/functions/v1/mcp-connect");
    expect(JSON.parse(resync.body ?? "{}")).toEqual({
      resync_from_secret: true,
      tenant_id: "tenant-a",
      name: "Cursor",
      connection_id: "connection-a",
    });

    const buttons = screen.getAllByRole("button");
    await user.click(buttons[buttons.length - 1]);
    await waitFor(async () =>
      expect(
        (await requestsTo("/rest/v1/agent_mcp_connections")).filter(
          (r) => r.method === "DELETE",
        ),
      ).toHaveLength(1),
    );
    const del = (await requestsTo("/rest/v1/agent_mcp_connections")).find(
      (r) => r.method === "DELETE",
    );
    expect(del?.search).toBe("?id=eq.connection-a");
  });
});
