import type { Json, Tables } from "../_shared/database.types.ts";

/** Tool fields used by the loop, including legacy MCP descriptions sent as JSON. */
export type ToolRow = Pick<
  Tables<"agent_tools">,
  | "id"
  | "name"
  | "display_name"
  | "input_schema"
  | "handler_kind"
  | "handler_ref"
  | "requires_approval"
  | "enabled"
> & { description: Json | null };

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
