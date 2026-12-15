// claude-mcp — an MCP server that lets Carmen (and any AIOS agent) talk to
// "Claude the developer/assistant" directly, the same way David asks Claude for
// things.
//
// It speaks JSON-RPC 2.0 over HTTP (the dialect mcp-connect / _shared/mcp-tools
// already use), so Carmen connects to it like any other MCP server. Each
// tools/call fires a REAL Claude Code on the web session via the Routines API
// (https://platform.claude.com/docs/en/api/claude-code/routines-fire) and
// returns the session URL. Claude then works on the repo autonomously and opens
// a pull request — exactly like a normal Claude Code session.
//
// Tools exposed:
//   - request_dev_task : code/feature/bugfix work → Claude implements + opens a PR
//   - ask_claude       : any general request (research, analysis, writing, planning)
//
// When Carmen asks for help, the request also instructs Claude to: TEACH her
// (write a reusable skin into public.ai_skills so she can do it herself next
// time + record it in docs/carmen-learned-skills.md), KEEP DAVID UPDATED with
// the result, and FIX-ON-FAIL (if a previously-taught skin failed, fix it and
// let her retry). The tenant + agent are resolved server-side from the caller's
// bearer (no UUID has to be passed by the model).
//
// Required Supabase secrets:
//   CLAUDE_ROUTINE_ID     trig_… id of the routine created at claude.ai/code/routines
//   CLAUDE_ROUTINE_TOKEN  sk-ant-oat01-… per-routine bearer token
//   CLAUDE_MCP_BEARER     shared secret Carmen's MCP client must present (protects this endpoint)
// Optional:
//   CLAUDE_DEV_ROUTINE_ID / CLAUDE_DEV_ROUTINE_TOKEN  separate routine for dev tasks
//   CLAUDE_ROUTINE_BETA   override the experimental beta header (defaults below)
//   CLAUDE_DEFAULT_TENANT_ID  fallback tenant when one can't be resolved from the bearer
// redeploy: revert to the original claude-mcp (no dispatch WhatsApp ping) so Carmen's own
// session-URL relay is the single message — the extra ping had caused duplicate messages.

import { handleRequest } from "./request.ts";

Deno.serve(handleRequest);
