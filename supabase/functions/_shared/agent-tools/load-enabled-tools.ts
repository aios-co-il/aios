import {
  readStoredAgentToolRow,
  type AgentToolRow,
} from "./read-agent-tool.ts";

/** Log and drop invalid rows from a Supabase select result. */
export function loadEnabledAgentToolsFromQuery(
  data: unknown,
  context: { tenantId: string },
): Array<AgentToolRow> {
  const out: Array<AgentToolRow> = [];
  if (!Array.isArray(data)) {
    return out;
  }
  for (const row of data) {
    const tool = readStoredAgentToolRow(row);
    if (!tool) {
      console.warn("[agent-tools] skipping invalid stored tool row", {
        tenantId: context.tenantId,
        id: (row as { id?: string })?.id ?? null,
        name: (row as { name?: string })?.name ?? null,
      });
      continue;
    }
    if (!tool.enabled) {
      continue;
    }
    out.push(tool);
  }
  return out;
}
