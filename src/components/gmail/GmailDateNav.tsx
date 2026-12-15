import { useState } from "react";
import { addDays, format, startOfDay, startOfWeek, subDays } from "date-fns";
import { he } from "date-fns/locale";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Inbox } from "./useInbox";

/** Steps the date range a day at a time, picks a range, and offers today, this week and 30 days. */
export function GmailDateNav({ inbox }: { inbox: Inbox }) {
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const range = inbox.dateRange;

  /** Moves the whole range by some days; with no range, starts from today. */
  function shiftDays(days: number) {
    inbox.setDateRange((prev) => {
      const from = prev?.from ?? new Date();
      const to = prev?.to ?? from;
      return { from: addDays(from, days), to: addDays(to, days) };
    });
    inbox.paging.resetPagination();
  }

  /** Shows from `from` to today, clearing the search. */
  function showUntilToday(from: (today: Date) => Date) {
    const today = startOfDay(new Date());
    inbox.showRange({ from: from(today), to: today }, true);
  }

  return (
    <>
      <div className="flex items-center gap-1 border rounded-md bg-background px-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => shiftDays(1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-sm font-medium px-2"
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              {rangeLabel(range)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="center">
            <Calendar
              mode="range"
              selected={range}
              onSelect={(next) => {
                inbox.showRange(next);
                if (next?.from && next?.to) {
                  setDatePickerOpen(false);
                }
              }}
              className={cn("p-3 pointer-events-auto")}
            />
          </PopoverContent>
        </Popover>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => shiftDays(-1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <QuickRange
          label="היום"
          onClick={() => showUntilToday((today) => today)}
        />
        <QuickRange
          label="השבוע"
          onClick={() =>
            showUntilToday((today) => startOfWeek(today, { weekStartsOn: 0 }))
          }
        />
        <QuickRange
          label="30 יום"
          onClick={() => showUntilToday((today) => subDays(today, 30))}
        />
      </div>
    </>
  );
}

/** The chosen range in Hebrew, or a prompt to choose one. */
function rangeLabel(range: DateRange | undefined): string {
  if (!range?.from) {
    return "בחר טווח תאריכים";
  }
  const from = format(range.from, "d בMMMM yyyy", { locale: he });
  return range.to
    ? `${from} - ${format(range.to, "d בMMMM yyyy", { locale: he })}`
    : from;
}

/** One quick-range button. */
function QuickRange({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-8 text-xs"
      onClick={onClick}
    >
      {label}
    </Button>
  );
}
