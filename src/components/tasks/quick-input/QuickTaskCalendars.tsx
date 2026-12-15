import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { TimeSlotPicker } from "../TimeSlotPicker";

/** Pick when to do the task (and the time), or clear it. */
export function ExecutionCalendar({
  date,
  time,
  disabled,
  onDate,
  onTime,
}: {
  date?: Date;
  time: string | null;
  disabled?: boolean;
  onDate: (date: Date | undefined) => void;
  onTime: (time: string | null) => void;
}) {
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">
        מתי לבצע / להציג ביומן
      </p>
      <Calendar
        mode="single"
        selected={date}
        onSelect={onDate}
        initialFocus
        className="p-0 pointer-events-auto"
      />
      <TimeSlotPicker value={time} onChange={onTime} disabled={disabled} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full h-7 text-xs"
        onClick={() => {
          onDate(undefined);
          onTime(null);
        }}
      >
        נקה תאריך ביצוע
      </Button>
    </>
  );
}

/** Pick the deadline, or clear it. */
export function TargetCalendar({
  date,
  onDate,
}: {
  date?: Date;
  onDate: (date: Date | undefined) => void;
}) {
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">
        עד מתי להשלים (דדליין)
      </p>
      <Calendar
        mode="single"
        selected={date}
        onSelect={onDate}
        initialFocus
        className="p-0 pointer-events-auto"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full h-7 text-xs"
        onClick={() => onDate(undefined)}
      >
        נקה תאריך יעד
      </Button>
    </>
  );
}
