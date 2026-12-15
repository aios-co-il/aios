/** Groups the tenant's leads by phone and counts what hangs off each one. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { LeadRow } from "./tenant-leads.ts";

/** A lead in a duplicate group, with the rows that hang off it counted. */
export interface LeadInfo {
  id: string;
  company_name: string;
  status: string;
  response_status: string | null;
  created_at: string;
  updated_at: string;
  updates_count: number;
  tasks_count: number;
  messages_count: number;
  tags_count: number;
}

/** Leads that share one phone once it is reduced to digits. */
export interface DuplicateGroup {
  normalized_phone: string;
  leads: Array<LeadInfo>;
}

/** Leads by their phone's digits, for phones of 9 to 15 digits. */
function byPhone(leads: Array<LeadRow>): Map<string, Array<LeadRow>> {
  const phoneGroups: Map<string, Array<LeadRow>> = new Map();
  for (const lead of leads) {
    const normalized = lead.phone?.replace(/[^0-9]/g, "") || "";
    if (normalized.length >= 9 && normalized.length <= 15) {
      const group = phoneGroups.get(normalized) ?? [];
      group.push(lead);
      phoneGroups.set(normalized, group);
    }
  }
  return phoneGroups;
}

/** The lead with its updates, tasks, messages and tags counted. */
async function enrich(
  supabase: SupabaseClient,
  lead: LeadRow,
): Promise<LeadInfo> {
  const [updatesRes, tasksRes, messagesRes, tagsRes] = await Promise.all([
    supabase
      .from("lead_updates")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", lead.id),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", lead.id),
    supabase
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", lead.id),
    supabase
      .from("chat_contact_tags")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", lead.id),
  ]);
  return {
    id: lead.id,
    company_name: lead.company_name,
    status: lead.status,
    response_status: lead.response_status,
    created_at: lead.created_at,
    updated_at: lead.updated_at,
    updates_count: updatesRes.count || 0,
    tasks_count: tasksRes.count || 0,
    messages_count: messagesRes.count || 0,
    tags_count: tagsRes.count || 0,
  };
}

/** Every phone more than one lead shares, its leads counted one by one. */
export async function duplicateGroups(
  supabase: SupabaseClient,
  leads: Array<LeadRow>,
): Promise<Array<DuplicateGroup>> {
  const groups: Array<DuplicateGroup> = [];
  for (const [phone, phoneLeads] of byPhone(leads)) {
    if (phoneLeads.length > 1) {
      const enriched: Array<LeadInfo> = [];
      for (const lead of phoneLeads) {
        enriched.push(await enrich(supabase, lead));
      }
      groups.push({ normalized_phone: phone, leads: enriched });
    }
  }
  return groups;
}
