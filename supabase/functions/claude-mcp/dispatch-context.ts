import type { Database } from "../_shared/database.types.ts";
import { getErrorMessage } from "../_shared/errors/error-message.ts";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Create the existing service client with its generated database contract. */
function sbClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

// MEMORY: pull the last few Carmen → Claude dispatches for this tenant so a fresh
// routine session knows what was already asked (and where it landed) instead of
// starting cold. Returns a prompt block, or '' when there's nothing / no tenant.
/** Recall the tenant's recent dispatches before preparing the routine prompt. */
export async function recentDispatchContext(
  tenantId: string | null,
): Promise<string> {
  if (!tenantId) {
    return "";
  }
  const sb = sbClient();
  if (!sb) {
    return "";
  }
  try {
    const { data } = await sb
      .from("claude_dispatches")
      .select("created_at, tool, request_text, session_url, status")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(5);
    const rows = data || [];
    if (!rows.length) {
      return "";
    }
    const lines = rows.map((r) => {
      const when = String(r.created_at || "")
        .slice(0, 16)
        .replace("T", " ");
      const what = String(r.request_text || "")
        .replace(/\s+/g, " ")
        .slice(0, 200);
      const tag = r.tool === "request_dev_task" ? "DEV" : "ASK";
      const sess = r.session_url ? ` — ${r.session_url}` : "";
      return `• [${when} · ${tag} · ${r.status || "dispatched"}] ${what}${sess}`;
    });
    return (
      `\n\n--- RECENT CONTEXT — what Carmen already asked Claude (most recent first) ---\n` +
      `Before starting, read docs/carmen-learned-skills.md and the list below. If this request ` +
      `duplicates or continues earlier work, build on it (check the prior session / its PR) instead ` +
      `of starting over.\n` +
      lines.join("\n")
    );
  } catch (e) {
    console.error(
      "[claude-mcp] recentDispatchContext failed:",
      getErrorMessage(e),
    );
    return "";
  }
}

// VISIBILITY (durable): persist the dispatch so David has a record of what Carmen
// asked + the live session URL, and future sessions can recall it. Never throws.
/** Record the dispatch for the tenant's durable activity history. */
export async function logDispatch(args: {
  tenantId: string | null;
  agentId: string | null;
  tool: string;
  requestText: string;
  context: string;
  branch: string;
  sessionUrl: string;
}): Promise<void> {
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    await sb.from("claude_dispatches").insert({
      tenant_id: args.tenantId,
      agent_id: args.agentId,
      tool: args.tool,
      request_text: args.requestText,
      context: args.context || null,
      branch: args.branch || null,
      session_url: args.sessionUrl || null,
    });
  } catch (e) {
    console.error("[claude-mcp] logDispatch failed:", getErrorMessage(e));
  }
}
