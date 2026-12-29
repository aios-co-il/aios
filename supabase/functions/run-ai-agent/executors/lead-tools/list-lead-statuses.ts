import type { ToolExecutionContext } from "../../tool-context.ts";
import { loadLeadStatusOptions } from "./lead-status-options.ts";

/** Lists the stages and response statuses a lead of the caller's org can have. */
export function executeListLeadStatuses(
  _args: Record<string, never>,
  { supabase, tenantId }: Pick<ToolExecutionContext, "supabase" | "tenantId">,
) {
  return loadLeadStatusOptions(supabase, tenantId);
}
