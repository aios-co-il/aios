import type { Json } from "../_shared/database.types.ts";

/** OpenAI-compatible function call recorded in the conversation. */
export interface ToolCall {
  id?: string;
  type?: string;
  extra_content?: Record<string, unknown>;
  function?: { name?: Json; arguments?: string };
}

/** A message sent to the provider, including tool observations. */
export interface RunMessage {
  role: string;
  content?: string | null;
  tool_calls?: Array<ToolCall>;
  tool_call_id?: string;
}

/** Provider tool definition. JSON Schema is an opaque provider document. */
export interface OpenAITool {
  type: string;
  function: { name: string; description: Json; parameters: Json };
}

/** The first model choice and usage used by the ReAct loop. */
export interface CompletionResponse {
  choices?: Array<{ message?: RunMessage }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}
