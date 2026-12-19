import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { withTestQuery } from "@/test/withTestQuery";
import type { CalendarEvent } from "./InteractiveCalendarTypes";
import { InteractiveCalendar } from "./InteractiveCalendar";

const calendarApi = vi.hoisted(() => ({
  getCalendarEvents: vi.fn(),
  updateCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}));

const taskStore = vi.hoisted(() => ({
  from: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/calendarApi", () => calendarApi);
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: taskStore.from },
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user" }),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant" }),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("react-big-calendar", () => ({
  dateFnsLocalizer: () => ({}),
  Calendar: ({
    events,
    onSelectEvent,
  }: {
    events: Array<CalendarEvent>;
    onSelectEvent: (event: CalendarEvent) => void;
  }) =>
    events.map((event, index) => (
      <button key={index} onClick={() => onSelectEvent(event)}>
        {event.title}
      </button>
    )),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  taskStore.from.mockReturnValue({
    select: () => ({ eq: () => ({ maybeSingle: taskStore.get }) }),
    update: taskStore.update,
  });
  taskStore.get.mockResolvedValue({
    data: { id: "task", status: "todo" },
    error: null,
  });
  taskStore.update.mockReturnValue({
    eq: vi.fn().mockResolvedValue({ error: null }),
  });
  calendarApi.deleteCalendarEvent.mockResolvedValue({});
});

describe("calendar event deletion", () => {
  it.each([undefined, 123, "", "  "])(
    "rejects unusable provider identity %j before changing a linked task",
    async (id) => {
      calendarApi.getCalendarEvents.mockResolvedValue({
        events: [{ id, summary: "Meeting", start: { date: "2026-12-19" } }],
      });
      const user = userEvent.setup();
      render(withTestQuery(<InteractiveCalendar />));

      await user.click(await screen.findByRole("button", { name: "Meeting" }));
      await user.click(screen.getByRole("button", { name: "מחק אירוע" }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "שגיאה במחיקת האירוע: לא ניתן למחוק אירוע ללא מזהה תקין",
        ),
      );
      expect(taskStore.from).not.toHaveBeenCalled();
      expect(taskStore.update).not.toHaveBeenCalled();
      expect(calendarApi.deleteCalendarEvent).not.toHaveBeenCalled();
    },
  );

  it("keeps the linked-task write before deletion for an identified event", async () => {
    calendarApi.getCalendarEvents.mockResolvedValue({
      events: [
        { id: "event", summary: "Meeting", start: { date: "2026-12-19" } },
      ],
    });
    const user = userEvent.setup();
    render(withTestQuery(<InteractiveCalendar />));

    await user.click(await screen.findByRole("button", { name: "Meeting" }));
    await user.click(screen.getByRole("button", { name: "מחק אירוע" }));

    await waitFor(() =>
      expect(calendarApi.deleteCalendarEvent).toHaveBeenCalledWith("event", {
        tenantId: "tenant",
        provider: "direct",
      }),
    );
    expect(taskStore.update).toHaveBeenCalledWith({
      status: "done",
      google_calendar_event_id: null,
    });
    expect(taskStore.update.mock.invocationCallOrder[0]).toBeLessThan(
      calendarApi.deleteCalendarEvent.mock.invocationCallOrder[0],
    );
  });
});
