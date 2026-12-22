/**
 * Columns authenticated browsers may read on agent_mcp_connections (matches
 * column GRANT SELECT in 20261009000000_production_baseline.sql). Excludes
 * auth_url, oauth_tokens, and client_metadata — PostgREST rejects select('*')
 * with 42501.
 */
const AGENT_MCP_CONNECTIONS_COLUMNS = [
  "id",
  "tenant_id",
  "agent_id",
  "name",
  "url",
  "transport",
  "state",
  "available_tools",
  "last_error",
  "created_at",
  "updated_at",
] as const;

export const AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT =
  AGENT_MCP_CONNECTIONS_COLUMNS.join(", ");

/** Never request OAuth secrets or server-only metadata from the browser. */
export const FORBIDDEN_AGENT_MCP_CONNECTION_COLUMNS = [
  "auth_url",
  "oauth_tokens",
  "client_metadata",
] as const;
