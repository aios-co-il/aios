import type { ToolExecutionContext } from "../tool-context.ts";
import { scopeFrom } from "./scope.ts";
import { executeClientRecordTool } from "../executors/client-records/dispatch.ts";

export function clientRecordRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): unknown {
  const {
    supabase,
    tenantId,
    callerCampaignerId,
    surface,
    humanRequesterUserId,
    name,
  } = context;

  return executeClientRecordTool(
    { name, args } as Parameters<typeof executeClientRecordTool>[0],
    {
      ...scopeFrom(context),
      supabase,
      tenantId,
      callerCampaignerId,
      humanRequesterUserId,
      surface,
    },
  );
}
