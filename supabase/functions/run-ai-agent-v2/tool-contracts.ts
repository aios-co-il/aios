import type { Tables } from "../_shared/database.types.ts";
import { z } from "npm:zod@3.25.76";
import { InvalidModelResponseError } from "./llm-response.ts";

const actionSchema = z.object({
  tool_name: z.string(),
  tool_input: z.unknown(),
});

/** Persisted tool action envelope; arguments remain an opaque protocol payload. */
export function readToolAction(value: unknown) {
  const parsed = actionSchema.safeParse(value);

  return parsed.success ? parsed.data : null;
}

const oauthSchema = z.object({
  bearer: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
});

/** A configured invalid credential must fail before transport instead of becoming anonymous. */
export function readMcpOAuth(value: unknown) {
  const parsed = oauthSchema.safeParse(value ?? {});

  if (!parsed.success) {
    console.warn("[run-ai-agent-v2] refused malformed MCP authorization");
    throw new Error("Invalid MCP authorization configuration");
  }

  return parsed.data;
}

const mcpToolSchema = z.object({
  name: z.string(),
  description: z.string().nullish(),
  inputSchema: z.unknown(),
});

/** Registered MCP tools must carry a string name before they become callable. */
export function readMcpTool(value: unknown) {
  return mcpToolSchema.safeParse(value);
}

/** Read the native JSON result with the existing nullish-envelope fallback. */
export function readMcpResult(
  value: Tables<"agent_action_log">["observation"],
) {
  if (value === null) {
    throw new Error("Null MCP response");
  }

  return typeof value === "object" && !Array.isArray(value) && "result" in value
    ? (value.result ?? value)
    : value;
}

/** Decode native tool JSON before any approval or dispatch can use substituted arguments. */
export function readToolInput(
  text: string | null | undefined,
): Tables<"agent_approval_queue">["tool_input"] {
  try {
    return JSON.parse(text ?? "{}");
  } catch {
    console.warn("[run-ai-agent-v2] rejected malformed tool arguments");
    throw new InvalidModelResponseError();
  }
}
