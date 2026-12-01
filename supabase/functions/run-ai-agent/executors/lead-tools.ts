import { executeCreateLead } from "./create-lead.ts";
import {
  listLeadsInputSchema,
  updateLeadStatusInputSchema,
  addLeadUpdateInputSchema,
  updateLeadInputSchema,
  deleteLeadInputSchema,
} from "./lead-tools-input.ts";
import { requireUpdateEntityScope } from "../database-contracts.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

import { leadUpdateFields, type LeadFields } from "./lead-update-fields.ts";

type LeadRequest =
  | { name: "create_lead"; args: LeadFields & { contact_name: string } }
  | { name: "list_leads"; args: { status?: string; limit?: number } }
  | { name: "update_lead_status"; args: { lead_id: string; status: string } }
  | { name: "add_lead_update"; args: { lead_id: string; content: string } }
  | { name: "update_lead"; args: LeadFields & { lead_id: string } }
  | { name: "delete_lead"; args: { lead_id: string } };

interface LeadToolContext {
  supabase: DbClient;
  tenantId: string;
  userId: string | null;
  accessibleTenantIds: Array<string>;
}

/** Executes agency-lead operations after the dispatcher resolves caller scope. */
export async function executeLeadTool(
  request: LeadRequest,
  context: LeadToolContext,
) {
  const { name, args } = request;
  const { supabase, userId, accessibleTenantIds } = context;
  switch (name) {
    case "create_lead": {
      return executeCreateLead(args, context);
    }
    case "list_leads": {
      const input = listLeadsInputSchema.parse(args);

      let query = supabase
        .from("leads")
        .select(
          "id, company_name, contact_name, phone, status, source, created_at",
        )
        .in("tenant_id", accessibleTenantIds)
        .order("created_at", { ascending: false })
        .limit(input.limit || 20);
      if (input.status) {
        query = query.eq("status", input.status ?? "");
      }
      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return { count: data.length, leads: data };
    }
    case "update_lead_status": {
      const input = updateLeadStatusInputSchema.parse(args);

      const { data, error } = await supabase
        .from("leads")
        .update({ status: input.status })
        .eq("id", input.lead_id)
        .in("tenant_id", accessibleTenantIds)
        .select("id, company_name, status")
        .single();
      if (error) {
        throw error;
      }
      return data;
    }
    case "add_lead_update": {
      const input = addLeadUpdateInputSchema.parse(args);

      await requireUpdateEntityScope(
        supabase,
        "leads",
        input.lead_id,
        accessibleTenantIds,
      );
      if (userId == null) {
        throw new Error("lead_updates.user_id is required");
      }
      const { data, error } = await supabase
        .from("lead_updates")
        .insert({
          lead_id: input.lead_id,
          user_id: userId,
          content: input.content,
        })
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      return { update_id: data.id };
    }
    case "update_lead": {
      const input = updateLeadInputSchema.parse(args);

      const updates = leadUpdateFields(args);
      const { data, error } = await supabase
        .from("leads")
        .update(updates)
        .eq("id", input.lead_id)
        .in("tenant_id", accessibleTenantIds)
        .select("id, company_name, status")
        .single();
      if (error) {
        throw error;
      }
      return data;
    }
    case "delete_lead": {
      const input = deleteLeadInputSchema.parse(args);

      const { data, error } = await supabase
        .from("leads")
        .update({ archived_at: new Date().toISOString(), archived_by: null })
        .eq("id", input.lead_id)
        .in("tenant_id", accessibleTenantIds)
        .is("archived_at", null)
        .select("id")
        .maybeSingle();
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("הליד לא נמצא או כבר בארכיון");
      }
      return { success: true, archived_id: input.lead_id };
    }
  }
}
