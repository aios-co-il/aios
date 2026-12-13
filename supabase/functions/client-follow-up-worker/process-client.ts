// The follow-up notifications one client is due: to its campaigners, then to
// its managers, once the follow-up date's 08:30 slot has passed.
import { getActiveCampaigners } from "./campaigners.ts";
import type { ClientRow, WorkerClient } from "./client-row.ts";
import { getManagers } from "./managers.ts";
import { notifyRecipients } from "./notify-recipients.ts";
import { isFollowUpDue } from "./schedule.ts";

/** Results of this client's due notifications; [] when none is due. */
export async function processClient(supabase: WorkerClient, client: ClientRow) {
  if (!client.follow_up_date) {
    return [];
  }
  if (!["active", "onboarding"].includes(client.status)) {
    return [];
  }
  if (!isFollowUpDue(client.follow_up_date)) {
    return [];
  }

  const campaigners = await getActiveCampaigners(supabase, client.id);
  const assigneeNames = campaigners.map((c) => c.full_name).filter(Boolean);
  const results: Array<unknown> = [];

  if (!client.follow_up_campaigner_notified_at) {
    results.push(
      ...(await notifyRecipients(
        supabase,
        client,
        "client_follow_up_reminder",
        "follow_up_campaigner_notified_at",
        campaigners,
        assigneeNames,
      )),
    );
  }

  if (!client.follow_up_manager_notified_at) {
    const managers = await getManagers(supabase, client);
    results.push(
      ...(await notifyRecipients(
        supabase,
        client,
        "client_follow_up_reminder_manager",
        "follow_up_manager_notified_at",
        managers,
        assigneeNames,
      )),
    );
  }

  return results;
}
