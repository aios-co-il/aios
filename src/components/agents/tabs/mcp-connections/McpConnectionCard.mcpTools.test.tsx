import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { McpConnectionCard } from "./McpConnectionCard";

it("shows valid tool names and excludes invalid siblings from the count", () => {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  render(
    <McpConnectionCard
      connection={{
        id: "connection",
        agent_id: null,
        auth_url: null,
        client_metadata: null,
        created_at: "2026-12-01",
        updated_at: "2026-12-01",
        last_error: null,
        name: "Server",
        oauth_tokens: null,
        state: "ready",
        tenant_id: "tenant",
        transport: "sse",
        url: "https://example.com/mcp",
        available_tools: [
          { name: "valid" },
          { name: 42, private_marker: "private-mcp-payload" },
        ],
      }}
      resyncing={false}
      onResync={vi.fn()}
      onDisconnect={vi.fn()}
    />,
  );

  expect(screen.getByText("valid")).toBeVisible();
  expect(screen.getByText("1")).toBeVisible();
  expect(screen.queryByText("42")).not.toBeInTheDocument();
  expect(warning).toHaveBeenCalledOnce();
  expect(JSON.stringify(warning.mock.calls)).not.toContain(
    "private-mcp-payload",
  );
  warning.mockRestore();
});
