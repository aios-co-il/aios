import { type ToolRoute } from "../route.ts";
import { leadToolRoute } from "../lead-tool-route.ts";

export const leadToolsRoutes: Record<string, ToolRoute> = {
  create_lead: leadToolRoute,
  list_leads: leadToolRoute,
  list_lead_statuses: leadToolRoute,
  update_lead_status: leadToolRoute,
  add_lead_update: leadToolRoute,
  update_lead: leadToolRoute,
  delete_lead: leadToolRoute,
};
