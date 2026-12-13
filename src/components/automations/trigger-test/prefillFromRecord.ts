import { getDefaultPayload, type TriggerKind } from "./triggerDefaults";
import type { TestPayload, TestRecord } from "./types";

/** The trigger's sample data with the picked record's fields and id filled in. */
export function prefillFromRecord(
  triggerType: string,
  kind: TriggerKind,
  entity: TestRecord,
): TestPayload {
  const payload: TestPayload = { ...getDefaultPayload(triggerType) };
  if (kind.isLeadTrigger) {
    payload.contact_name = entity.contact_name || "";
    payload.phone = entity.phone || "";
    payload.email = entity.email || "";
    payload.source = entity.source || "other";
    payload.status = entity.status || "new";
    payload.notes = entity.notes || "";
    payload._lead_id = entity.id;
  } else if (kind.isClientTrigger) {
    payload.contact_name = entity.contact_name || "";
    payload.phone = entity.phone || "";
    payload.email = entity.email || "";
    payload.status = entity.status || "active";
    payload._client_id = entity.id;
  } else if (kind.isTaskTrigger) {
    payload.title = entity.title || "";
    payload.description = entity.description || "";
    payload.status = entity.status || "pending";
    payload._task_id = entity.id;
  }
  return payload;
}
