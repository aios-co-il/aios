import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ScheduleType = "immediate" | "scheduled" | "recurring";

/** How the new task runs: now, once at a time, or on a cron expression. */
export function NewTaskScheduleFields({
  scheduleType,
  onScheduleType,
  scheduledAt,
  onScheduledAt,
  cron,
  onCron,
}: {
  scheduleType: ScheduleType;
  onScheduleType: (value: ScheduleType) => void;
  scheduledAt: string;
  onScheduledAt: (value: string) => void;
  cron: string;
  onCron: (value: string) => void;
}) {
  return (
    <>
      <div>
        <Label>סוג הרצה</Label>
        <Select
          value={scheduleType}
          onValueChange={(v) => onScheduleType(v as ScheduleType)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="immediate">מיידי</SelectItem>
            <SelectItem value="scheduled">מתוזמן (פעם אחת)</SelectItem>
            <SelectItem value="recurring">חוזר (Cron)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {scheduleType === "scheduled" && (
        <div>
          <Label>תאריך ושעה</Label>
          <Input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => onScheduledAt(e.target.value)}
          />
        </div>
      )}
      {scheduleType === "recurring" && (
        <div>
          <Label>ביטוי Cron</Label>
          <Input
            value={cron}
            onChange={(e) => onCron(e.target.value)}
            placeholder="0 9 * * *"
            className="font-mono"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            לדוגמה: <code>0 9 * * *</code> = כל יום ב-09:00
          </p>
        </div>
      )}
    </>
  );
}
