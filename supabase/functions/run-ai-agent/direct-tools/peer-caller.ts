/**
 * Callers that are Carmen herself under another name. Lilo, David's Claude, reaches
 * Carmen's tools through carmen-tools-mcp with `?agent=claude`; David decided on
 * 13.12 that she runs them exactly as Carmen does, so the direct approval queue
 * (DIRECT_APPROVAL_TOOLS) does not apply to her. Each tool's own gate still does.
 */
const CARMEN_PEER_CALLERS: ReadonlySet<string> = new Set(["claude"]);

/** Turns the peer rule off without a deploy: CARMEN_MCP_PEER_DIRECT=off. */
const KILL_SWITCH = "CARMEN_MCP_PEER_DIRECT";

/** Whether this direct caller runs Carmen's tools as Carmen, without the direct queue. */
export function runsAsCarmen(
  caller: string,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  if ((env(KILL_SWITCH) ?? "").trim().toLowerCase() === "off") {
    return false;
  }

  return CARMEN_PEER_CALLERS.has(caller);
}
