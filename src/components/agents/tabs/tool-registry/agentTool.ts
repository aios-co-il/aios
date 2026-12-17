import {
  isHandlerKind,
  readToolInputSchema,
  type AgentToolRow,
  type ToolInputSchema,
} from "@functions/_shared/agent-tools/read-agent-tool.ts";

/** One `agent_tools` row as the registry edits it. */
export type AgentTool = Omit<AgentToolRow, "id"> & {
  id?: string;
  category: string | null;
};

export type ToolDraft = Omit<AgentTool, "handler_kind"> & {
  handler_kind: string;
};

const EMPTY_SCHEMA: ToolInputSchema = { type: "object", properties: {} };

export const EMPTY_TOOL: AgentTool = {
  tenant_id: "",
  name: "",
  display_name: "",
  category: "general",
  description: "",
  input_schema: EMPTY_SCHEMA,
  handler_kind: "edge",
  handler_ref: "",
  requires_approval: false,
  enabled: true,
};

export { isHandlerKind, readToolInputSchema };
export type { ToolInputSchema };

/** Validate each stored definition before exposing the registry editor model. */
export function readAgentTool(
  row: Omit<
    AgentTool,
    "handler_kind" | "input_schema" | "enabled" | "requires_approval" | "id"
  > & {
    id?: string;
    handler_kind: string;
    input_schema: unknown;
    enabled: boolean | null;
    requires_approval: boolean | null;
  },
): AgentTool {
  if (!isHandlerKind(row.handler_kind)) {
    throw new Error("invalid handler kind");
  }
  return {
    ...row,
    tenant_id: row.tenant_id || null,
    handler_kind: row.handler_kind,
    input_schema: readToolInputSchema(row.input_schema ?? EMPTY_SCHEMA),
    enabled: row.enabled ?? false,
    requires_approval: row.requires_approval ?? false,
  };
}
