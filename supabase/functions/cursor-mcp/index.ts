// cursor-mcp — MCP server that lets Carmen (and Grok Bot) escalate to Cursor Cloud Agents.
//
// Grok Bot → Cursor: Settings → Plugins → custom MCP → …/cursor-mcp/mcp + CURSOR_MCP_BEARER
// Carmen (legacy): …/cursor-mcp + CURSOR_MCP_BEARER via mcp-connect
//
// Tools:
//   - request_dev_task : code/feature/bugfix → Cursor implements + opens a PR
//   - ask_cursor       : research / analysis / planning / investigation
//   - generate_creative: send a job to the sticky AIOS Creative Direct image chat
//
// Required Supabase secrets:
//   CURSOR_API_KEY          API key from https://cursor.com/dashboard/api
//   CURSOR_MCP_BEARER       Carmen's MCP client (mcp-connect / agent_mcp_connections)
//   GROK_CURSOR_MCP_BEARER  Grok Bot direct → Cursor only (separate from Carmen)
// Optional:
//   CURSOR_STARTING_REF     default main
//   CURSOR_CLOUD_ENV_NAME   named Cursor cloud environment (preferred over bare repos)
//   CURSOR_MODEL_ID         e.g. composer-2.5 — omit for account default
//   CURSOR_AUTO_CREATE_PR   "false" to disable auto PR (default true)
//   CURSOR_DEFAULT_TENANT_ID fallback tenant when bearer can't resolve one
//   CURSOR_STICKY_AGENT_ID  force one global sticky agent id (bc-…)
//   CURSOR_STICKY           "false" to disable sticky reuse (default true)

import { handleRequest } from "./request.ts";

Deno.serve(handleRequest);
