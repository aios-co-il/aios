/** AIOS's agent tools in an org's account. */
import { isRecord } from "../_shared/is-record.ts";
import { type ElevenLabsApi, textField } from "./eleven-api.ts";
import type { AgentTemplate } from "./template.ts";

/**
 * Creates each tool, or updates the one of the same name that the org's agent already has, and
 * returns their ids. `created` is called with each new tool's path, so a failed run can undo it.
 */
export async function copyTools(
  api: ElevenLabsApi,
  tools: AgentTemplate["tools"],
  current: Map<string, string>,
  created: (path: string) => void,
): Promise<Array<string>> {
  const ids: Array<string> = [];
  for (const tool of tools) {
    const known = current.get(tool.name);
    if (known) {
      await api("PATCH", `/v1/convai/tools/${known}`, { tool_config: tool });
      ids.push(known);
      continue;
    }
    const made = await api("POST", "/v1/convai/tools", { tool_config: tool });
    const id = textField(made, "id");
    created(`/v1/convai/tools/${id}`);
    ids.push(id);
  }
  return ids;
}

/** The names and ids of the tools an agent has now. */
export async function agentTools(
  api: ElevenLabsApi,
  agent: Record<string, unknown>,
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const id of toolIds(agent)) {
    const { tool_config } = await api("GET", `/v1/convai/tools/${id}`);
    if (isRecord(tool_config) && typeof tool_config.name === "string") {
      names.set(tool_config.name, id);
    }
  }
  return names;
}

function toolIds(agent: Record<string, unknown>): Array<string> {
  const path = ["conversation_config", "agent", "prompt", "tool_ids"];
  const ids = path.reduce<unknown>(
    (at, key) => (isRecord(at) ? at[key] : undefined),
    agent,
  );
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string")
    : [];
}
