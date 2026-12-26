import type { Tables } from "../_shared/database.types.ts";

/** Generated tool columns read by the ReAct loop. */
export type ToolRow = Pick<
  Tables<"agent_tools">,
  | "description"
  | "id"
  | "name"
  | "display_name"
  | "input_schema"
  | "handler_kind"
  | "handler_ref"
  | "requires_approval"
  | "enabled"
>;

/** A legacy MCP descriptor crosses the provider wire before recovery validation lands. */
export type McpToolWire = Omit<
  ToolRow,
  "description" | "requires_approval" | "handler_kind" | "input_schema"
> & {
  description: unknown;
  input_schema: unknown;
  requires_approval: false;
  handler_kind: "mcp";
};

/** Tools originate either in typed rows or in unvalidated MCP wire descriptors. */
export type RuntimeTool = ToolRow | McpToolWire;

/** Persisted run columns used by execution and its authorization gate. */
export type RunRow = Pick<
  Tables<"agent_runs">,
  | "id"
  | "tenant_id"
  | "agent_id"
  | "user_id"
  | "goal"
  | "context"
  | "status"
  | "current_step"
  | "max_steps"
  | "model"
  | "total_tokens_in"
  | "total_tokens_out"
  | "total_cost_usd"
  | "conversation_id"
>;
