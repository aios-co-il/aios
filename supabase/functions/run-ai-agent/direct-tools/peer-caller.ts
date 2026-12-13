/**
 * Callers that are Carmen herself under another name. Lilo, David's Claude, reaches
 * Carmen's tools through carmen-tools-mcp with `?agent=claude`; David decided on
 * 13.12 that she runs them exactly as Carmen does, so the direct approval queue
 * (DIRECT_APPROVAL_TOOLS) does not apply to her. Each tool's own gate still does.
 */
const CARMEN_PEER_CALLERS: ReadonlySet<string> = new Set(["claude"]);

/**
 * Off until the exposed MCP key is rotated: set CARMEN_MCP_PEER_DIRECT=on to turn
 * the peer rule on, and remove it (or set anything else) to turn it off, no deploy.
 */
const SWITCH = "CARMEN_MCP_PEER_DIRECT";

/** Whether this direct caller runs Carmen's tools as Carmen, without the direct queue. */
export function runsAsCarmen(
  caller: string,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  if ((env(SWITCH) ?? "").trim().toLowerCase() !== "on") {
    return false;
  }

  return CARMEN_PEER_CALLERS.has(caller);
}
