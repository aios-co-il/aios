// Coexistence syncs (a number also used in the WhatsApp Business app): the
// line's settings record the last contacts sync and the history sync progress.
import type { LineChange } from "../request/line-change.ts";

/** smb_app_state_sync: when contacts last synced, and how many. */
export async function recordContactsSync(change: LineChange): Promise<void> {
  const { admin, integration, settings, value } = change;
  const { error: syncUpdateError } = await admin
    .from("tenant_integrations")
    .update({
      settings: {
        ...settings,
        contacts_sync_last_event_at: new Date().toISOString(),
        contacts_sync_last_count: Array.isArray(value.state_sync)
          ? value.state_sync.length
          : 0,
      },
    })
    .eq("id", integration.id);
  if (syncUpdateError) {
    throw syncUpdateError;
  }
}

/** history: the last chunk's progress and error, after its messages are stored. */
export async function recordHistorySync(change: LineChange): Promise<void> {
  const { admin, integration, settings, value } = change;
  const history = Array.isArray(value.history) ? value.history : [];
  const lastChunk = history.at(-1);
  const { error: historyUpdateError } = await admin
    .from("tenant_integrations")
    .update({
      settings: {
        ...settings,
        history_sync_last_event_at: new Date().toISOString(),
        history_sync_progress:
          lastChunk?.metadata?.progress ??
          settings.history_sync_progress ??
          null,
        history_sync_error: lastChunk?.errors?.[0]?.message ?? null,
      },
    })
    .eq("id", integration.id);
  if (historyUpdateError) {
    throw historyUpdateError;
  }
}
