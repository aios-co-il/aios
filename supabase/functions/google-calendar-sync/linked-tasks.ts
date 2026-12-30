/** Finds the AIOS tasks linked to a user's changed Google events. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Event ids per task query, so the request URL stays short. */
const IDS_PER_QUERY = 100;

/** A task linked to a Google event, as far as the sync reads it. */
export type LinkedTask = {
  id: string;
  tenant_id: string;
  title: string | null;
  due_date: string | null;
  due_time: string | null;
  duration_minutes: number | null;
  google_calendar_event_id: string;
};

/** The orgs the user is a member of. */
async function memberTenantIds(
  serviceClient: SupabaseClient,
  userId: string,
): Promise<Array<string>> {
  // tenant-scope: the synced user's own memberships, which scope the task reads.
  const { data, error } = await serviceClient
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId);
  if (error) {
    throw new Error(`calendar sync memberships: ${error.message}`);
  }
  return (data ?? []).map((row: { tenant_id: string }) => row.tenant_id);
}

/**
 * The tasks linked to these events in the user's orgs, one query per
 * IDS_PER_QUERY events. A failed read throws, so the sync token is not saved
 * and the next push reads the same changes again.
 */
export async function linkedTasks(
  serviceClient: SupabaseClient,
  userId: string,
  eventIds: Array<string>,
): Promise<Array<LinkedTask>> {
  if (eventIds.length === 0) {
    return [];
  }
  const tenantIds = await memberTenantIds(serviceClient, userId);
  if (tenantIds.length === 0) {
    return [];
  }

  const tasks: Array<LinkedTask> = [];
  for (let from = 0; from < eventIds.length; from += IDS_PER_QUERY) {
    // tenant-scope: one calendar serves all of its user's orgs; the list is their memberships.
    const { data, error } = await serviceClient
      .from("tasks")
      .select(
        "id, tenant_id, title, due_date, due_time, duration_minutes, google_calendar_event_id",
      )
      .in("tenant_id", tenantIds)
      .in(
        "google_calendar_event_id",
        eventIds.slice(from, from + IDS_PER_QUERY),
      );
    if (error) {
      throw new Error(`calendar sync linked tasks: ${error.message}`);
    }
    tasks.push(...((data ?? []) as Array<LinkedTask>));
  }
  return tasks;
}
