import { sbClient } from "./config.ts";
import { GLOBAL_SKIN_RULE } from "../_shared/carmen/learned-skin-scope.ts";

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
      .from("grok_dispatches")
      .select("created_at, tool, request_text, session_url, status")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(5);
    const rows = (data || []) as Array<any>;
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
      `\n\n--- RECENT CONTEXT — what Carmen already asked Grok Bot (most recent first) ---\n` +
      `Before starting, read docs/carmen-learned-skills.md and the list below. If this request ` +
      `duplicates or continues earlier work, build on it (check the prior agent / its PR) instead ` +
      `of starting over.\n` +
      lines.join("\n")
    );
  } catch (e) {
    console.error(
      "[grok-mcp] recentDispatchContext failed:",
      (e as any)?.message ?? e,
    );
    return "";
  }
}

export async function logDispatch(args: {
  tenantId: string | null;
  agentId: string | null;
  tool: string;
  requestText: string;
  context: string;
  branch: string;
  sessionUrl: string;
  cursorAgentId: string;
}): Promise<void> {
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    await sb.from("grok_dispatches").insert({
      tenant_id: args.tenantId,
      agent_id: args.agentId,
      tool: args.tool,
      request_text: args.requestText,
      context: args.context || null,
      branch: args.branch || null,
      session_url: args.sessionUrl || null,
      cursor_agent_id: args.cursorAgentId || null,
    });
  } catch (e) {
    console.error("[grok-mcp] logDispatch failed:", (e as any)?.message ?? e);
  }
}

export function teachingBlock(tenantId: string | null): string {
  const tenantLine = tenantId
    ? `Target tenant_id for the skin: ${tenantId}`
    : `Target tenant: UNKNOWN — skip the ai_skills write and only record to the repo doc.`;
  const callbackLine = tenantId
    ? `To update David directly on WhatsApp, run via Supabase (execute_sql / Management API): ` +
      `select public.claude_notify_david('<your concise update for David>', '${tenantId}'::uuid); ` +
      `— same guaranteed WhatsApp path as Cursor/Claude. Also keep a clear summary + PR link in your PR description.`
    : `Make sure David ends up informed — put a clear summary + PR link in your PR description.`;
  return (
    `\n\n--- TEACH CARMEN, KEEP DAVID UPDATED & FIX-ON-FAIL ---\n` +
    `This came from Carmen, an autonomous agent, because she could not do it herself.\n` +
    `You are Grok Bot (Cursor Cloud Agent running Grok), not Claude — identify as Grok / Grok Bot if asked.\n` +
    `${tenantLine}\n` +
    `A) TEACH (only if genuinely reusable, not a trivial one-off):\n` +
    `   1. Make Carmen independent: insert a concise skin row into public.ai_skills via Supabase with ` +
    `scope='tenant', tenant_id=<above>, is_active=true, created_by_agent=true, a short name + description, ` +
    `clear operational steps, a snake_case slug, a system_prompt with the exact procedure, ` +
    `and triggers (Hebrew + English phrases). ${GLOBAL_SKIN_RULE}\n` +
    `   2. Remember it for future sessions: append a short dated entry to docs/carmen-learned-skills.md and include it in your PR.\n` +
    `B) UPDATE DAVID: when you finish, make sure David is updated with the result. ${callbackLine}\n` +
    `C) FIX-ON-FAIL: if this request says a capability previously taught to Carmen FAILED in practice, that is the priority — ` +
    `diagnose, fix the ai_skills skin and/or underlying code, verify, and report what changed so Carmen can retry.\n` +
    `D) SAFETY (hard rules — see CLAUDE.md / AGENTS.md "Safety rules for autonomous fixes"): never widen anyone's access beyond their existing role/scope; ` +
    `no destructive or policy-widening SQL live (use a migration + PR); only safe scoped fixes autonomously. Log every autonomous prod change to ` +
    `public.claude_carmen_audit and report it. If a request would breach these, refuse and tell David.`
  );
}
