// grok-mcp — MCP server that lets Carmen escalate to Grok Bot.
//
// Preferred path: POST to David's Grok Bot Cursor Automation webhook
// (GROK_BOT_WEBHOOK_URL + GROK_BOT_WEBHOOK_KEY). Grok Bot wakes, does the work,
// and replies to Carmen via carmen-mcp / ask_carmen.
//
// Fallback (when webhook secrets are unset): launch a Cursor Cloud Agent pinned
// to a Grok model (sticky per tenant via grok_sticky_agents).
//
// JSON-RPC 2.0 over HTTP (mcp-connect / _shared/mcp-tools dialect).
//
// Tools:
//   - request_dev_task : code/feature/bugfix → Grok implements + opens a PR
//   - ask_grok         : research / analysis / planning / investigation
//
// Required Supabase secrets:
//   GROK_MCP_BEARER     shared secret Carmen's MCP client must present
//                       (falls back to CURSOR_MCP_BEARER if unset)
// Webhook mode (recommended):
//   GROK_BOT_WEBHOOK_URL   https://api2.cursor.sh/automations/webhook/…
//   GROK_BOT_WEBHOOK_KEY   Bearer token from the automation panel
// Cloud-agent fallback:
//   CURSOR_API_KEY
// Optional:
//   GROK_MODEL_ID       default cursor-grok-4.6-high-fast
//   GROK_STICKY         "false" to disable sticky reuse (default true)
//   GROK_STICKY_AGENT_ID force one global sticky agent id (bc-…)
//   CURSOR_CLOUD_ENV_NAME / CURSOR_STARTING_REF / CURSOR_AUTO_CREATE_PR
//   CURSOR_DEFAULT_TENANT_ID / CLAUDE_DEFAULT_TENANT_ID  fallback tenant

import { handleRequest } from "./request.ts";

Deno.serve(handleRequest);
