import { describe, expect, it } from "vitest";
import {
  AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT,
  FORBIDDEN_AGENT_MCP_CONNECTION_COLUMNS,
} from "./agentMcpConnectionsClientSelect";

describe("agentMcpConnectionsClientSelect", () => {
  it("never exposes secret MCP columns in authenticated selects", () => {
    for (const col of FORBIDDEN_AGENT_MCP_CONNECTION_COLUMNS) {
      expect(AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT).not.toContain(col);
    }
    expect(AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT).not.toBe("*");
  });

  it("includes fields the MCP connections tab renders", () => {
    const cols = AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT.split(", ").map(
      (c) => c.trim(),
    );
    expect(cols).toContain("name");
    expect(cols).toContain("url");
    expect(cols).toContain("state");
    expect(cols).toContain("available_tools");
    expect(cols).toContain("last_error");
  });
});
