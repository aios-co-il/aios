import { z } from "npm:zod@3.25.76";
import { runtimePayloadSchema } from "../_shared/agent-runtime/payload.ts";

const actionSchema = z.object({
  tool_name: z.string(),
  tool_input: runtimePayloadSchema.optional(),
});

/** Persisted tool action envelope; arguments remain an opaque protocol payload. */
export function readToolAction(value: unknown) {
  const parsed = actionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

const oauthSchema = z.object({ bearer: z.string().optional() }).catch({});

/** OAuth fields used by an MCP connection. */
export function readMcpOAuth(value: unknown) {
  return oauthSchema.parse(value);
}

const mcpToolSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  inputSchema: runtimePayloadSchema.optional(),
});

/** Registered MCP tools must carry a string name before they become callable. */
export function readMcpTool(value: unknown) {
  return mcpToolSchema.safeParse(value);
}

const mcpResultSchema = z.object({ result: runtimePayloadSchema });

/** Extract only the protocol result, retaining bare JSON responses for compatibility. */
export function readMcpResult(value: unknown) {
  const p = mcpResultSchema.safeParse(value);
  return p.success ? p.data.result : runtimePayloadSchema.parse(value);
}
