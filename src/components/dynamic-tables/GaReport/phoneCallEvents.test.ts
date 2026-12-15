import { describe, expect, it } from "vitest";
import { phoneCallEvents } from "./phoneCallEvents";

describe("phoneCallEvents", () => {
  it("sums phone events by name using the larger count, largest first", () => {
    const events = phoneCallEvents([
      {
        id: "1",
        data: { event_name: "phone_click", event_count: 2, key_events: 5 },
      },
      { id: "2", data: { event_name: "Maskyoo_call", event_count: 9 } },
      { id: "3", data: { event_name: "phone_click", event_count: 3 } },
      { id: "4", data: { event_name: "form_submit", event_count: 50 } },
    ]);
    expect(events).toEqual([
      { eventName: "Maskyoo_call", total: 9 },
      { eventName: "phone_click", total: 8 },
    ]);
  });
});
