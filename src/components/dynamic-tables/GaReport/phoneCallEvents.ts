import type { GaRecord } from "./gaRecord";

/** One phone-call event and its count over the period. */
export interface PhoneCallEvent {
  eventName: string;
  total: number;
}

const PHONE_WORDS = ["phone", "call", "tel", "click_to_call", "maskyoo"];

/**
 * Phone-call events (by name) summed from event_total rows, largest first.
 * Each row counts the larger of its event count and key events.
 */
export function phoneCallEvents(
  eventRecords: Array<GaRecord>,
): Array<PhoneCallEvent> {
  const phoneEventMap = new Map<string, number>();
  for (const r of eventRecords) {
    const eventName = (r.data.event_name || "").toLowerCase();
    if (!PHONE_WORDS.some((word) => eventName.includes(word))) {
      continue;
    }
    const displayName = r.data.event_name || "Unknown";
    const keyEvents = Number(r.data.key_events) || 0;
    const eventCount = Number(r.data.event_count) || 0;
    const count = Math.max(eventCount, keyEvents);
    phoneEventMap.set(
      displayName,
      (phoneEventMap.get(displayName) ?? 0) + count,
    );
  }
  const events: Array<PhoneCallEvent> = [];
  for (const [eventName, total] of phoneEventMap.entries()) {
    events.push({ eventName, total });
  }
  return events.sort((a, b) => b.total - a.total);
}
