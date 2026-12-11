/** Sends one task notification request; the fan-out calls back into the sender. */
export type SendTaskNotification = (
  supabase: any,
  requestBody: any,
) => Promise<any>;

/**
 * A task update goes to the task's campaigner and collaborators except its
 * author: one request per peer, each naming that peer and the updater.
 */
export async function fanOutTaskUpdate(
  supabase: any,
  requestBody: any,
  task: any,
  notificationType: string,
  send: SendTaskNotification,
) {
  const authorUserId = String(requestBody?.data?.user_id || "").trim();
  let authorCampaignerId: string | null = null;
  let updaterName = String(requestBody?.data?.updater_name || "").trim();
  if (authorUserId) {
    const { data: authorProfile, error: authorError } = await supabase
      .from("profiles")
      .select("campaigner_id, full_name")
      .eq("id", authorUserId)
      .maybeSingle();
    if (authorError) {
      throw authorError;
    }
    authorCampaignerId = authorProfile?.campaigner_id || null;
    updaterName = updaterName || String(authorProfile?.full_name || "").trim();
  }
  const recipientIds = new Set<string>();
  if (task.campaigner_id && task.campaigner_id !== authorCampaignerId) {
    recipientIds.add(task.campaigner_id);
  }
  const { data: collabs, error: collabError } = await supabase
    .from("task_collaborators")
    .select("campaigner_id")
    .eq("task_id", task.id);
  if (collabError) {
    throw collabError;
  }
  for (const row of collabs || []) {
    if (row.campaigner_id && row.campaigner_id !== authorCampaignerId) {
      recipientIds.add(row.campaigner_id);
    }
  }
  if (recipientIds.size === 0) {
    return {
      handled: true,
      sent: false,
      reason: "no peer recipients for task update",
      task_id: task.id,
    };
  }
  const results = [];
  for (const recipientId of recipientIds) {
    results.push(
      await send(supabase, {
        ...requestBody,
        data: {
          ...(requestBody?.data || {}),
          notify_campaigner_id: recipientId,
          updater_name: updaterName,
        },
      }),
    );
  }
  return {
    handled: true,
    sent: results.some((result) => result.sent),
    task_id: task.id,
    notification_type: notificationType,
    recipients: results,
  };
}
