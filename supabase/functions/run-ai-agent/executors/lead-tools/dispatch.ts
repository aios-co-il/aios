import { executeCreateLead } from "./create-lead.ts";
import { executeListLeads } from "./list-leads.ts";
import { executeListLeadStatuses } from "./list-lead-statuses.ts";
import { executeUpdateLeadStatus } from "./update-lead-status.ts";
import { executeAddLeadUpdate } from "./add-lead-update.ts";
import { executeUpdateLead } from "./update-lead.ts";
import { executeDeleteLead } from "./delete-lead.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

type LeadRequest =
  | { name: "create_lead"; args: Parameters<typeof executeCreateLead>[0] }
  | { name: "list_leads"; args: Parameters<typeof executeListLeads>[0] }
  | {
      name: "list_lead_statuses";
      args: Parameters<typeof executeListLeadStatuses>[0];
    }
  | {
      name: "update_lead_status";
      args: Parameters<typeof executeUpdateLeadStatus>[0];
    }
  | {
      name: "add_lead_update";
      args: Parameters<typeof executeAddLeadUpdate>[0];
    }
  | { name: "update_lead"; args: Parameters<typeof executeUpdateLead>[0] }
  | { name: "delete_lead"; args: Parameters<typeof executeDeleteLead>[0] };

/** Dispatches lead operations after the caller scope has been resolved. */
export async function executeLeadTool(
  request: LeadRequest,
  context: Pick<
    ToolExecutionContext,
    "supabase" | "tenantId" | "actorUserId" | "accessibleTenantIds"
  >,
) {
  switch (request.name) {
    case "create_lead":
      return executeCreateLead(request.args, context);
    case "list_leads":
      return executeListLeads(request.args, context);
    case "list_lead_statuses":
      return executeListLeadStatuses(request.args, context);
    case "update_lead_status":
      return executeUpdateLeadStatus(request.args, context);
    case "add_lead_update":
      return executeAddLeadUpdate(request.args, context);
    case "update_lead":
      return executeUpdateLead(request.args, context);
    case "delete_lead":
      return executeDeleteLead(request.args, context);
  }
}
