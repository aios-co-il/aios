import { CHANNEL_PAYLOADS } from "./channelPayloads";
import { ENTITY_FIELDS } from "./entityFields";
import { ENTITY_PAYLOADS } from "./entityPayloads";
import { MESSAGE_FIELDS } from "./messageFields";
import { OTHER_FIELDS } from "./otherFields";
import type { FieldDef, TestPayload } from "./types";

function pick<T>(maps: Array<Record<string, () => T>>, key: string) {
  return maps.find((map) => Object.prototype.hasOwnProperty.call(map, key))?.[
    key
  ];
}

/** Sample data a test run starts from, per trigger type. */
export function getDefaultPayload(triggerType: string): TestPayload {
  const make = pick([ENTITY_PAYLOADS, CHANNEL_PAYLOADS], triggerType);
  return make ? make() : {};
}

/** The inputs the panel shows per trigger type; unknown types get a JSON box. */
export function getFieldDefs(triggerType: string): Array<FieldDef> {
  const make = pick([ENTITY_FIELDS, MESSAGE_FIELDS, OTHER_FIELDS], triggerType);
  if (make) {
    return make();
  }
  return [
    {
      key: "_json_payload",
      label: "JSON Payload",
      type: "json",
      placeholder: "{}",
    },
  ];
}

/** What kind of trigger this is, for the picker and the inputs. */
export function triggerKind(triggerType: string) {
  const isLeadTrigger = triggerType.startsWith("lead_");
  const isClientTrigger = triggerType.startsWith("client_");
  const isTaskTrigger = triggerType.startsWith("task_");
  return {
    isLeadTrigger,
    isClientTrigger,
    isTaskTrigger,
    hasRecords: isLeadTrigger || isClientTrigger || isTaskTrigger,
    isScheduled: triggerType.startsWith("scheduled_"),
    isJsonOnly: ["inbound_webhook_task", "inbound_webhook_lead"].includes(
      triggerType,
    ),
  };
}

export type TriggerKind = ReturnType<typeof triggerKind>;
