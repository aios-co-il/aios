/** What a coding-agent dispatch over MCP returns when the tool reply does not arrive in time. */

/** Coding-agent dispatch tools that often outlive a short HTTP wait. */
export function isCodingAgentDispatchTool(remoteName: string): boolean {
  const n = String(remoteName || "").toLowerCase();
  return (
    n === "request_dev_task" ||
    n === "ask_cursor" ||
    n === "ask_claude" ||
    n === "ask_grok" ||
    n === "ask_manus"
  );
}

/** Soft result so Carmen does not tell David "Cursor didn't receive" on client abort. */
export function codingAgentDispatchTimeoutResult(
  connName: string,
  remoteName: string,
): Record<string, unknown> {
  return {
    ok: false,
    timeout: true,
    delivery_unconfirmed: true,
    // Explicit machine-readable flag for prompts / future reconcile.
    do_not_claim_not_received: true,
    message:
      `MCP ${connName}/${remoteName} timed out waiting for the tool reply. ` +
      `The coding agent may still have received the request and opened a bc- session. ` +
      `Do NOT tell David that Cursor/Claude/Grok "didn't receive" the request. ` +
      `Say delivery could not be confirmed yet; check list_dev_tasks / recent sessions, ` +
      `or use attach_dev_task_session if a bc- URL appears.`,
  };
}
