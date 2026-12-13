/** ChatGPT Workspace / Work Mode — repo-connected agent, not the OpenAI API Carmen uses. */

export type WorkspaceProvider = "chatgpt" | "codex";

export {
  missingWorkspaceMessage,
  workspaceAgentCreds,
  workspaceConversationKey,
} from "./workspace-agent/creds.ts";
export {
  assertWorkspaceAccessToken,
  normalizeWorkspaceTriggerId,
  validateWorkspaceTriggerId,
  workspaceAgentTriggerUrl,
} from "./workspace-agent/trigger-id.ts";
export {
  formatWorkspaceTriggerError,
  triggerWorkspaceAgentRun,
  type WorkspaceTriggerResult,
} from "./workspace-agent/trigger.ts";
export { probeWorkspaceAgent } from "./workspace-agent/probe.ts";
