/** Merges one duplicate group into the lead that stays. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { LeadInfo } from "./duplicate-groups.ts";
import { type MovedCounts, moveDuplicateRows } from "./lead-moves.ts";
import { hasRealStatus } from "./master-choice.ts";

/** What the whole run did, summed over its groups. */
export type MergeResults = {
  groups_processed: number;
  leads_deleted: number;
  tags_transferred: number;
  updates_transferred: number;
  tasks_transferred: number;
  messages_transferred: number;
  statuses_updated: number;
  details: Array<GroupResult>;
};

/** What one group did, as the answer lists it. */
export type GroupResult = {
  phone: string;
  master_id: string;
  master_name: string;
  duplicates_to_delete: Array<string>;
  actions: Array<string>;
};

/** One group: the tenant, the lead that stays and the ones that go. */
export type GroupMerge = {
  tenantId: string;
  phone: string;
  master: LeadInfo;
  duplicates: Array<LeadInfo>;
};

/** Gives the master a duplicate's real status, or its longer name. */
async function improveMaster(
  supabase: SupabaseClient,
  { master, duplicates }: GroupMerge,
  results: MergeResults,
  actions: Array<string>,
): Promise<void> {
  const bestStatus = duplicates.find((d) => hasRealStatus(d.response_status));
  if (bestStatus && !hasRealStatus(master.response_status)) {
    await supabase
      .from("leads")
      .update({ response_status: bestStatus.response_status })
      .eq("id", master.id);
    results.statuses_updated++;
    actions.push(`Updated status to ${bestStatus.response_status}`);
  }
  const bestName = duplicates.find(
    (d) =>
      d.company_name &&
      d.company_name.length > (master.company_name?.length || 0),
  );
  if (bestName) {
    await supabase
      .from("leads")
      .update({ company_name: bestName.company_name })
      .eq("id", master.id);
    actions.push(`Updated company name to ${bestName.company_name}`);
  }
}

/**
 * Moves everything on the duplicates to the master, improves the master and
 * deletes the duplicates. The moves come first because the delete cascades;
 * a failed move throws before anything is deleted.
 */
export async function mergeGroup(
  supabase: SupabaseClient,
  group: GroupMerge,
  results: MergeResults,
  actions: Array<string>,
): Promise<void> {
  const duplicateIds = group.duplicates.map((d) => d.id);
  const moved: MovedCounts = await moveDuplicateRows(supabase, {
    tenantId: group.tenantId,
    masterId: group.master.id,
    duplicateIds,
  });
  results.tags_transferred += moved.tags;
  results.updates_transferred += moved.updates;
  results.tasks_transferred += moved.tasks;
  results.messages_transferred += moved.messages;
  actions.push(
    `Transferred ${moved.tags} tags, ${moved.updates} updates, ${moved.tasks} tasks, ${moved.messages} messages and ${moved.sourceEvents} source events`,
  );
  await improveMaster(supabase, group, results, actions);
  const { error: deleteError } = await supabase
    .from("leads")
    .delete()
    .in("id", duplicateIds);
  if (deleteError) {
    console.error(`Error deleting duplicates for ${group.phone}:`, deleteError);
    actions.push(`Error deleting: ${deleteError.message}`);
  } else {
    results.leads_deleted += duplicateIds.length;
    actions.push(`Deleted ${duplicateIds.length} duplicate leads`);
  }
}
