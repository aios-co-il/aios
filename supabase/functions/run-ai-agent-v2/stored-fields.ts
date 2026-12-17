import type { Json } from "../_shared/database.types.ts";

/** Named fields read from storage; keep legacy wire values until their consumer narrows them. */
export function storedToolAction(value: Json) {
  const row =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return { tool_name: row.tool_name, tool_input: row.tool_input };
}

/** OAuth authorization text; interpolation retains legacy scalar coercion. */
export function storedBearer(value: Json) {
  const row =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return row.bearer;
}

/** Registered MCP descriptor fields, before the callable-tool boundary. */
export function storedMcpTool(value: Json) {
  if (value === null) {
    throw new TypeError("Cannot read properties of null (reading 'name')");
  }
  const row = typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    name: row.name,
    description: row.description,
    inputSchema: row.inputSchema,
  };
}
