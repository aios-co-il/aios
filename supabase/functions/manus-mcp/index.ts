// manus-mcp — an MCP server that lets Carmen (and any AIOS agent) talk to
// Manus AI directly, the same way David asks Manus for things.
//
// It speaks JSON-RPC 2.0 over HTTP (same dialect as claude-mcp), so Carmen
// connects to it like any other MCP server. Each tools/call fires a real
// Manus task via the Manus API v2 and returns the task URL + share URL.
// Manus then works autonomously (with GitHub, Supabase, and all connectors)
// and can notify David via manus-notify when finished.
//
// Key behaviours:
//   - All tasks are created inside the AfterLead Manus project (MANUS_PROJECT_ID)
//     so Manus automatically receives the full project context + all credentials.
//   - Session continuity: if there is already an active (pending/running) Manus
//     task from the same tenant created within the last 24 h, new requests are
//     sent as follow-up messages to that task (task.sendMessage) rather than
//     opening a new task — keeping the full conversation context alive.
//
// Tools exposed:
//   - ask_manus        : any general request (research, analysis, writing, planning, code)
//   - request_dev_task : code/feature/bugfix work → Manus implements + opens a PR
//
// Required Supabase secrets:
//   MANUS_MCP_BEARER   shared secret Carmen's MCP client must present
// Optional:
//   MANUS_DEFAULT_TENANT_ID  fallback tenant when one can't be resolved from the bearer
//   MANUS_PROJECT_ID         Manus project ID to attach tasks to (default: oGUi7vCRzcPqA52KetUXnL)
//
// The Manus API key is read from tenant_integrations (integration_type='manus').

import { handleRequest } from "./request.ts";

Deno.serve(handleRequest);
