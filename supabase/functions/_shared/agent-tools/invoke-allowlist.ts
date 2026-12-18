/**
 * Edge functions `run-ai-agent-v2` and `resume-agent-run` may invoke on behalf
 * of a registered tool (service role). Fail closed: add new handlers here.
 */
const AGENT_TOOL_EDGE_INVOKE_ALLOWLIST = new Set([
  "carmen-fb-tools",
  "carmen-google-tools",
]);

/** Whether `handler_ref` names an edge function tools may invoke. */
export function isAgentToolEdgeInvokeAllowed(functionName: string): boolean {
  const name = functionName.trim();
  if (!name || name.includes("/") || name.includes("..")) {
    return false;
  }
  return AGENT_TOOL_EDGE_INVOKE_ALLOWLIST.has(name);
}

/** Logs and returns false when the invoke must be blocked. */
export function assertAgentToolEdgeInvokeAllowed(
  functionName: string,
): boolean {
  if (isAgentToolEdgeInvokeAllowed(functionName)) {
    return true;
  }
  console.warn("[agent-tools] rejected disallowed edge invoke", {
    function: functionName,
  });
  return false;
}
