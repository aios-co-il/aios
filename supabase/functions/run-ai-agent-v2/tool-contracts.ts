import type { Tables } from "../_shared/database.types.ts";
import { z } from "npm:zod@3.25.76";

const actionSchema = z.object({
  tool_name: z.string(),
  tool_input: z.unknown(),
});

/** Persisted tool action envelope; arguments remain an opaque protocol payload. */
export function readToolAction(value: unknown) {
  const parsed = actionSchema.safeParse(value);

  return parsed.success ? parsed.data : null;
}

const oauthSchema = z.object({ bearer: z.string().optional() }).catch(() => {
  console.warn("[run-ai-agent-v2] ignored malformed MCP authorization");
  return {};
});

/** OAuth fields used by an MCP connection. */
export function readMcpOAuth(value: unknown) {
  return oauthSchema.parse(value);
}

const mcpToolSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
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
