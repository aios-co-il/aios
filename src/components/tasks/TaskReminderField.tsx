import { Bell } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** The time a reminder takes when only its date is picked. */
const DEFAULT_REMINDER_TIME = "09:00";

/**
 * The "remind me" checkbox with its date and time fields, and a prompt while
 * the reminder still has no date (the form cannot save until it has one).
 */
export function TaskSelfReminder({
  enabled,
  onEnabledChange,
  value,
  onChange,
  defaultTime,
  disabled,
  inputClassName,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  value: string;
  onChange: (value: string) => void;
  defaultTime?: string;
  disabled?: boolean;
  inputClassName?: string;
}) {
  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            onEnabledChange(event.target.checked);
            if (!event.target.checked) {
              onChange("");
            }
          }}
          className="h-3.5 w-3.5 rounded border-input"
        />
        <Bell className="h-3.5 w-3.5 text-muted-foreground" />
        הזכר לי על המשימה
      </label>
      {enabled && (
        <TaskReminderField
          value={value}
          onChange={onChange}
          defaultTime={defaultTime}
          disabled={disabled}
          inputClassName={inputClassName}
        />
      )}
      {enabled && !value && (
        <p className="text-[11px] text-destructive">יש לבחור תאריך לתזכורת</p>
      )}
    </div>
  );
}

/**
 * A self-reminder's date and time as two fields, joined into the
 * `yyyy-MM-ddTHH:mm` value the task forms store. A single `datetime-local`
 * field stays empty until both parts are filled, so picking only a date left
 * the reminder blank and blocked the save without a word.
 */
export function TaskReminderField({
  value,
  onChange,
  defaultTime = DEFAULT_REMINDER_TIME,
  disabled,
  className,
  inputClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  defaultTime?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
}) {
  const { date, time } = splitReminder(value);

  return (
    <div className={cn("flex gap-2", className)}>
      <Input
        type="date"
        aria-label="תאריך התזכורת"
        value={date}
        onChange={(event) =>
          onChange(joinReminder(event.target.value, time || defaultTime))
        }
        disabled={disabled}
        className={cn("flex-1 min-w-0", inputClassName)}
      />
      <Input
        type="time"
        aria-label="שעת התזכורת"
        value={time}
        onChange={(event) =>
          onChange(joinReminder(date, event.target.value || defaultTime))
        }
        disabled={disabled || !date}
        className={cn("w-28 shrink-0", inputClassName)}
      />
    </div>
  );
}

/** The date and time parts of a `yyyy-MM-ddTHH:mm` value. */
function splitReminder(value: string): { date: string; time: string } {
  const [date = "", time = ""] = value.split("T");
  return { date, time: time.substring(0, 5) };
}

/** The `yyyy-MM-ddTHH:mm` value, or "" while no date is picked. */
function joinReminder(date: string, time: string): string {
  return date ? `${date}T${time || DEFAULT_REMINDER_TIME}` : "";
}
