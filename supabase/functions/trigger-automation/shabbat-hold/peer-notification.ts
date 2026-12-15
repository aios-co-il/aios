// The peer task notifications (app-sent) that a Shabbat hold queues, reduced
// to the fields trigger-automation reads when the worker replays them.
import type { HeldPeerNotification } from "../../_shared/shabbat/held-peer-notification.ts";
import { isRecord } from "../../_shared/is-record.ts";
import { taskUpdateEventKey } from "../../_shared/task-notification-dedupe.ts";

/** Task notifications the app sends itself; held ones are queued for replay. */
const PEER_TASK_NOTIFICATION_TYPES = new Set([
  "task_collaborator_added",
  "task_update_added",
]);

/** The fields trigger-automation reads for a peer notification, nothing else. */
export function heldPeerNotification(
  requestBody: unknown,
): HeldPeerNotification | null {
  const body = isRecord(requestBody) ? requestBody : {};
  const type = text(body.trigger_type, 64);
  if (!PEER_TASK_NOTIFICATION_TYPES.has(type)) {
    return null;
  }
  const raw = isRecord(body.data) ? body.data : {};
  const taskId = text(raw.task_id, 64);
  if (!taskId) {
    return null;
  }
  const data: Record<string, string> = { task_id: taskId };
  const fields: Array<[string, number]> = [
    ["notify_campaigner_id", 64],
    ["user_id", 64],
    ["updater_name", 200],
    ["update_content", 4000],
  ];
  for (const [field, max] of fields) {
    const value = text(raw[field], max);
    if (value) {
      data[field] = value;
    }
  }
  const holdKey =
    type === "task_collaborator_added"
      ? `collaborator:${data.notify_campaigner_id || ""}`
      : `update:${data.user_id || ""}:${taskUpdateEventKey(data.update_content || "")}`;
  return {
    task_id: taskId,
    notification_type: type,
    hold_key: holdKey,
    request_body: {
      trigger_type: type,
      tenant_id: text(body.tenant_id, 64) || null,
      data,
    },
  };
}

/** Trimmed string capped at max chars; "" for non-strings. */
export function text(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
