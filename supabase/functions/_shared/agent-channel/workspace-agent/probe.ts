import type { WorkspaceProvider } from "../workspace-agent.ts";
import { workspaceAgentCreds } from "./creds.ts";
import {
  assertWorkspaceAccessToken,
  normalizeWorkspaceTriggerId,
  validateWorkspaceTriggerId,
} from "./trigger-id.ts";

/** Config-only health check (does not enqueue a run). */
export async function probeWorkspaceAgent(
  provider: WorkspaceProvider,
  env: Record<string, string | undefined> = {},
): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
  trigger_id_prefix?: string;
}> {
  const { triggerId, accessToken } = workspaceAgentCreds(provider, env);
  const id = normalizeWorkspaceTriggerId(triggerId);
  const triggerProblem = validateWorkspaceTriggerId(id);
  if (triggerProblem) {
    return {
      ok: false,
      error: triggerProblem,
      trigger_id_prefix: id.slice(0, 6) || undefined,
    };
  }
  const tokenProblem = assertWorkspaceAccessToken(accessToken);
  if (tokenProblem) {
    return {
      ok: false,
      error: tokenProblem,
      trigger_id_prefix: id.slice(0, 10),
    };
  }
  return { ok: true, status: 200, trigger_id_prefix: id.slice(0, 10) };
}
