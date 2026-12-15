import type { Json } from "../../_shared/database.types.ts";

/** One turn of a Carmen conversation, as carmen_whatsapp_sessions stores it (JSON). */
export type HistoryTurn = Json;

/** The run payload fields the agent step reads or writes; the rest are template variables. */
export interface AgentPayload {
  [key: string]: unknown;
  command_text?: string;
  text?: string;
  user_name?: string;
  chat_id?: string;
  group_chat_id?: string;
  connection_user_id?: string;
  sender_phone?: string;
  phone?: string;
  _carmen_session_id?: string;
  _carmen_history?: Array<HistoryTurn>;
  _pending_session_history?: Array<HistoryTurn>;
}

/** An agent node's configuration in the Flow Builder. */
export interface AgentNodeConfig {
  agent_id?: string;
  step_instruction?: string;
  output_format?: unknown;
  skin_slugs?: unknown;
  skin?: string;
}

/** What run-ai-agent answers; output is the agent's text. */
export interface AgentResponse {
  [key: string]: unknown;
  success?: boolean;
  output?: string;
}
