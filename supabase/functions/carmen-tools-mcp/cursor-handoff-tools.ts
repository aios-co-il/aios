import {
  createCloudAgent,
  cursorApiKey,
  followUpCloudAgent,
} from "../_shared/agent-channel/cursor-api.ts";
import { fetchCursorAgentStatus } from "../_shared/cursor-handoff/cursor-status.ts";
import { readRequiredString, readUuid } from "./cursor-handoff-args.ts";
import { handleCursorLaunch } from "./cursor-handoff-launch.ts";
import { createCursorHandoffStore } from "./cursor-handoff-store.ts";
import type { CursorHandoffDeps } from "./cursor-handoff-types.ts";

export {
  CURSOR_HANDOFF_TOOLS,
  isCursorHandoffTool,
} from "./cursor-handoff-schemas.ts";
export type { CursorHandoffDeps } from "./cursor-handoff-types.ts";

/** Dispatches one Cursor handoff tool call, strictly scoped to the authenticated key's tenant. */
export async function callCursorHandoffTool(
  name: string,
  args: Record<string, unknown>,
  tenantId: string,
  deps: CursorHandoffDeps = defaultDeps(),
): Promise<Record<string, unknown>> {
  if (!tenantId || !tenantId.trim()) {
    throw new Error("Tenant context is required");
  }

  switch (name) {
    case "cursor_launch":
      return await handleCursorLaunch(
        args,
        tenantId,
        deps,
        requireApiKey(deps),
      );
    case "cursor_status":
      return await handleCursorStatus(args, tenantId, deps);
    case "cursor_message":
      return await handleCursorMessage(args, tenantId, deps);
    default:
      throw new Error(`Unknown Cursor handoff tool: ${name}`);
  }
}

/** Checks GET /v1/agents/{id} + latest run for a tenant-owned handoff. */
async function handleCursorStatus(
  args: Record<string, unknown>,
  tenantId: string,
  deps: CursorHandoffDeps,
): Promise<Record<string, unknown>> {
  const handoffId = readUuid(args.handoff_id, "handoff_id");
  const handoff = await deps.store.findHandoff(tenantId, handoffId);
  if (!handoff) {
    throw new Error("Handoff not found for tenant");
  }

  const live = await deps.getAgentStatus(
    requireApiKey(deps),
    handoff.cursor_agent_id,
  );
  await deps.store.updateCheckSnapshot(tenantId, handoff.id, {
    lastCheckedAt: new Date(deps.now()).toISOString(),
    runId: live.runId,
    prUrl: live.prUrl,
  });

  return {
    handoff_id: handoff.id,
    cursor_agent_id: handoff.cursor_agent_id,
    handoff_status: handoff.status,
    status: live.status,
    run_id: live.runId ?? handoff.run_id,
    branch: live.branch,
    pr_url: live.prUrl ?? handoff.pr_url,
    summary: live.summary,
    url: live.url,
  };
}

/** Sends a follow-up message to a tenant-owned handoff's Cursor agent session. */
async function handleCursorMessage(
  args: Record<string, unknown>,
  tenantId: string,
  deps: CursorHandoffDeps,
): Promise<Record<string, unknown>> {
  const handoffId = readUuid(args.handoff_id, "handoff_id");
  const text = readRequiredString(args.text, "text", 20_000);
  const handoff = await deps.store.findHandoff(tenantId, handoffId);
  if (!handoff) {
    throw new Error("Handoff not found for tenant");
  }

  const outcome = await deps.sendFollowUp(
    requireApiKey(deps),
    handoff.cursor_agent_id,
    text,
  );
  if (outcome.kind === "busy") {
    return {
      ok: false,
      kind: "busy",
      handoff_id: handoff.id,
      cursor_agent_id: outcome.id,
      url: outcome.url,
      message: "Cursor agent is currently busy; retry shortly.",
    };
  }
  if (outcome.kind === "gone") {
    return {
      ok: false,
      kind: "gone",
      handoff_id: handoff.id,
      cursor_agent_id: handoff.cursor_agent_id,
      message:
        "Cursor agent session is no longer available (gone or archived).",
    };
  }
  return {
    ok: true,
    kind: "ok",
    handoff_id: handoff.id,
    cursor_agent_id: outcome.id,
    url: outcome.url,
  };
}

/** Returns the configured Cursor API key or throws loudly. */
function requireApiKey(deps: CursorHandoffDeps): string {
  const key = deps.getApiKey();
  if (!key) {
    throw new Error("CURSOR_API_KEY is not configured");
  }
  return key;
}

/** Default production dependencies. */
function defaultDeps(): CursorHandoffDeps {
  return {
    store: createCursorHandoffStore(),
    getApiKey: () => cursorApiKey(),
    launchAgent: (args) => createCloudAgent(args),
    getAgentStatus: (apiKey, agentId) =>
      fetchCursorAgentStatus(apiKey, agentId),
    sendFollowUp: (apiKey, agentId, promptText) =>
      followUpCloudAgent(apiKey, agentId, promptText),
    now: () => Date.now(),
    newId: () => crypto.randomUUID(),
  };
}
