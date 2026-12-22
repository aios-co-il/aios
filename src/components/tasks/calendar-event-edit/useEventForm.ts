import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import type { CalendarEvent } from "./eventEditTypes";

/** The edit form's fields, filled from the event whenever a new event object arrives. */
export function useEventForm(event: CalendarEvent | null) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("");

  useEffect(() => {
    if (event) {
      setTitle(event.title || "");
      setDescription(event.description || "");

      try {
        const start = parseISO(event.start);
        const end = parseISO(event.end);
        setStartDate(format(start, "yyyy-MM-dd"));
        setStartTime(format(start, "HH:mm"));
        setEndDate(format(end, "yyyy-MM-dd"));
        setEndTime(format(end, "HH:mm"));
      } catch {
        setStartDate("");
        setStartTime("");
        setEndDate("");
        setEndTime("");
      }
    }
  }, [event]);

  return {
    title,
    setTitle,
    description,
    setDescription,
    startDate,
    setStartDate,
    startTime,
    setStartTime,
    endDate,
    setEndDate,
    endTime,
    setEndTime,
  };
}

export type EventForm = ReturnType<typeof useEventForm>;
