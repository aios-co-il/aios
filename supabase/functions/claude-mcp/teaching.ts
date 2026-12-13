import { GLOBAL_SKIN_RULE } from "../_shared/carmen/learned-skin-scope.ts";

// Appended to every help request so Claude (a) solves the task, (b) makes Carmen
// independent next time, (c) keeps David in the loop with the result, and (d)
// treats a failed previously-taught skin as a fix-and-retry job. Carmen's side
// mirrors this in her always-on instruction + the `claude_escalation` skin.
export function teachingBlock(
  tenantId: string | null,
  agentId: string | null,
): string {
  const tenantLine = tenantId
    ? `Target tenant_id for the skin: ${tenantId}`
    : `Target tenant: UNKNOWN — skip the ai_skills write and only record to the repo doc.`;
  const callbackLine = tenantId
    ? `To update David directly on WhatsApp, run this one line via your Supabase connector (execute_sql): ` +
      `select public.claude_notify_david('<your concise update for David>', '${tenantId}'::uuid); ` +
      `— it pushes the message to David's WhatsApp, guaranteed, independent of Carmen's live session. ` +
      `Also keep a clear summary + PR link in your PR description.`
    : `Make sure David ends up informed — put a clear summary + PR link in your PR description.`;
  return (
    `\n\n--- TEACH CARMEN, KEEP DAVID UPDATED & FIX-ON-FAIL ---\n` +
    `This came from Carmen, an autonomous agent, because she could not do it herself.\n` +
    `${tenantLine}\n` +
    `A) TEACH (only if genuinely reusable, not a trivial one-off):\n` +
    `   1. Make Carmen independent: insert a concise skin row into public.ai_skills via the Supabase connector with ` +
    `scope='tenant', tenant_id=<above>, is_active=true, created_by_agent=true, a short name + description, ` +
    `clear operational \`steps\`, a snake_case \`slug\`, a \`system_prompt\` with the exact procedure (which tools, in what order), ` +
    `and \`triggers\` (Hebrew + English phrases). Keep it tight and actionable. ${GLOBAL_SKIN_RULE}\n` +
    `   2. Remember it for your future sessions: append a short dated entry to docs/carmen-learned-skills.md and include it in your PR.\n` +
    `B) UPDATE DAVID: when you finish, make sure David is updated with the result. ${callbackLine}\n` +
    `C) FIX-ON-FAIL: if this request says a capability you previously taught Carmen FAILED in practice, that is the priority — ` +
    `diagnose the failure, fix the ai_skills skin and/or the underlying code, verify it works, and report exactly what you changed so Carmen can retry.\n` +
    `D) SAFETY (hard rules — see CLAUDE.md "Safety rules for autonomous fixes"): never widen anyone's access beyond their existing role/scope; ` +
    `no destructive or policy-widening SQL live (use a migration + PR); only safe scoped fixes autonomously. Log every autonomous prod change to ` +
    `public.claude_carmen_audit and report it. If a request would breach these, refuse and tell David.`
  );
}

/** Carmen's reply for a dev task that opened a new Claude session. */
export function dispatchedReply(url: string): string {
  return `✅ Dispatched the dev task to Claude Code. Claude is now working on it and will open a pull request when finished.\nSession: ${url}`;
}
