/** Read the saved action envelope without interpreting opaque tool arguments. */
export function storedToolAction(value: unknown) {
  return {
    tool_name:
      value !== null && typeof value === "object" && "tool_name" in value
        ? value.tool_name
        : undefined,
    tool_input:
      value !== null && typeof value === "object" && "tool_input" in value
        ? value.tool_input
        : undefined,
  };
}

/** OAuth authorization text; interpolation retains legacy scalar coercion. */
export function storedBearer(value: unknown) {
  return value !== null && typeof value === "object" && "bearer" in value
    ? value.bearer
    : undefined;
}

/** Registered MCP descriptor fields, before the callable-tool boundary. */
export function storedMcpTool(value: unknown) {
  if (value === null) {
    throw new TypeError("Cannot read properties of null (reading 'name')");
  }

  return {
    name: typeof value === "object" && "name" in value ? value.name : undefined,
    description:
      typeof value === "object" && "description" in value
        ? value.description
        : undefined,
    inputSchema:
      typeof value === "object" && "inputSchema" in value
        ? value.inputSchema
        : undefined,
  };
}
