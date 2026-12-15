import type { ToolExecutionContext } from "../tool-context.ts";
import { executeLeadTool } from "../executors/lead-tools/dispatch.ts";

/** Dispatches lead tools with the validated caller and tenant context. */
export function leadToolRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): unknown {
  const { name } = context;

  return executeLeadTool(
    { name, args } as Parameters<typeof executeLeadTool>[0],
    context,
  );
}
