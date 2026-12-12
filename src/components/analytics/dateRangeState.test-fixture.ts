import type { ComponentProps } from "react";
import type { Calendar } from "@/components/ui/calendar";

type CalendarProps = ComponentProps<typeof Calendar>;

/** What the mocked calendars and the flow under test share. */
export const calendarState = {
  /** The day the next "pick" click on a calendar chooses. */
  pick: new Date(2026, 0, 1),
  /** Each calendar's props from the latest render, by its position. */
  latest: [] as Array<CalendarProps>,
};
