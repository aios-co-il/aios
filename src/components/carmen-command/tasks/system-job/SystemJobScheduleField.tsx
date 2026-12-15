import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeCronHe } from "../../../../../supabase/functions/_shared/cron-next.ts";
import { dailyCronFromIsraelTime, israelNextRun } from "./israelTime";

const PRESETS = [
  { label: "כל 15 דקות", value: "*/15 * * * *" },
  { label: "כל 30 דקות", value: "*/30 * * * *" },
  { label: "כל שעה", value: "0 * * * *" },
  { label: "כל 6 שעות", value: "0 */6 * * *" },
];

/** UTC cron field with presets, an Israel-time daily picker and a preview. */
export function SystemJobScheduleField({
  schedule,
  onChange,
  valid,
  next,
}: {
  schedule: string;
  onChange: (schedule: string) => void;
  valid: boolean;
  next: string | null;
}) {
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label htmlFor="job-schedule">תזמון (cron, לפי UTC)</Label>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p.value}
            type="button"
            size="sm"
            variant={schedule === p.value ? "default" : "outline"}
            onClick={() => onChange(p.value)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          כל יום בשעה (שעון ישראל):
        </span>
        <Input
          type="time"
          className="h-8 w-32"
          onChange={(e) => {
            const daily = dailyCronFromIsraelTime(e.target.value);
            if (daily) {
              onChange(daily);
            }
          }}
        />
        <span className="text-xs text-muted-foreground">
          ההמרה לפי השעון הנוכחי; pg_cron רץ ב-UTC, אז במעבר שעון קיץ/חורף הריצה
          תזוז בשעה.
        </span>
      </div>
      <Input
        id="job-schedule"
        dir="ltr"
        className="font-mono"
        value={schedule}
        onChange={(e) => onChange(e.target.value)}
      />
      <p
        className={`text-xs ${valid ? "text-muted-foreground" : "text-destructive"}`}
      >
        {valid
          ? `${describeCronHe(schedule)} (UTC) · הריצה הבאה בשעון ישראל: ${
              next ? israelNextRun(next) : "—"
            }`
          : "תזמון לא תקין"}
      </p>
    </div>
  );
}
