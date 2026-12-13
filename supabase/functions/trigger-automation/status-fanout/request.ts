// The trigger-automation request a fan-out sends for a lead status change.
import { buildLeadStatusChangedData } from "../../_shared/automation-status/records.ts";

import type { LeadStatusChange } from "./step-change.ts";

/** Where a fan-out happens in the automation chain. */
export type FanoutContext = {
  tenantId: string;
  depth: number;
  chain: Array<string>;
};

/** The trigger-automation request that fires lead_status_changed for a change. */
export function leadStatusChangedRequest(
  change: LeadStatusChange,
  context: FanoutContext,
) {
  return {
    trigger_type: "lead_status_changed",
    tenant_id: context.tenantId,
    data: buildLeadStatusChangedData({
      id: change.leadId,
      kind: change.kind,
      newStatus: change.newStatus,
      oldStatus: change.oldStatus,
      tenant_id: context.tenantId,
    }),
    _execution_depth: context.depth + 1,
    _execution_chain: context.chain,
  };
}
