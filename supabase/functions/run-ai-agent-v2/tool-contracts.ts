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
  inputSchema: runtimePayloadSchema.optional(),
});

/** Registered MCP tools must carry a string name before they become callable. */
export function readMcpTool(value: unknown) {
  return mcpToolSchema.safeParse(value);
}

const mcpResultSchema = z.object({ result: runtimePayloadSchema });

/** Read the protocol result with the existing nullish-envelope fallback. */
export function readMcpResult(value: unknown) {
  const wire = runtimePayloadSchema.parse(value);
  if (wire === null) {
    throw new Error("Null MCP response");
  }
  const parsed = mcpResultSchema.safeParse(wire);
  return parsed.success ? (parsed.data.result ?? wire) : wire;
}
