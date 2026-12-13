// carmen-mcp — MCP server that lets Grok Bot (and other external agents) talk to Carmen.
//
// Grok Bot Settings → Plugins → Add custom MCP server:
//   URL: …/functions/v1/carmen-mcp/mcp   (Streamable HTTP — required by Grok Bot)
//   Header: Authorization: Bearer <CARMEN_MCP_BEARER>
//
// Legacy JSON-RPC (Carmen mcp-connect): …/functions/v1/carmen-mcp
//
// Tools:
//   - ask_carmen : question, data lookup, or action request → Carmen's text reply
//
// Required Supabase secrets:
//   CARMEN_MCP_BEARER   shared secret Grok Bot presents as Authorization: Bearer …
// Optional:
//   CARMEN_MCP_TENANT_ID   tenant for Carmen (falls back to CLAUDE_DEFAULT_TENANT_ID)
//   CARMEN_MCP_USER_ID     acting user for permissions (default David — full owner access)
//
// Code: handler.ts (auth, transport) → rpc-message.ts → tool-call.ts →
// carmen/ (run-ai-agent call, dispatch log).
import { handleCarmenMcp } from "./handler.ts";

Deno.serve(handleCarmenMcp);
