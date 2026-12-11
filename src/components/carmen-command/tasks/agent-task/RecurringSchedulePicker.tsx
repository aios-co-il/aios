import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { describeCronHe } from "../../../../../supabase/functions/_shared/cron-next.ts";
import {
  PRESET_LABELS,
  WEEKDAY_LABELS,
  buildCron,
  type RecurringPreset,
} from "@/lib/taskSchedulePresets";
import { fmt } from "./agentTaskFields";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** The recurring schedule: preset, its time or interval, and the next run. */
export function RecurringSchedulePicker({
  form,
}: {
  form: AgentTaskFormState;
}) {
  const { when, rec, setRec, cron, cronOk, nextRun } = form;

  function setPreset(preset: RecurringPreset) {
    setRec((r) => ({
      ...r,
      preset,
      cron: preset === "custom" ? buildCron(r) : r.cron,
    }));
  }

  return (
    <>
      {when === "recurring" && (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Select
              value={rec.preset}
              onValueChange={(v) => setPreset(v as RecurringPreset)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[120]">
                {(Object.keys(PRESET_LABELS) as Array<RecurringPreset>).map(
                  (p) => (
                    <SelectItem key={p} value={p}>
                      {PRESET_LABELS[p]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>

            {["daily", "weekdays", "weekly", "monthly"].includes(
              rec.preset,
            ) && (
              <Input
                type="time"
                value={rec.time}
                onChange={(e) => setRec({ ...rec, time: e.target.value })}
              />
            )}
            {rec.preset === "every_minutes" && (
              <Select
                value={String(rec.everyMinutes)}
                onValueChange={(v) =>
                  setRec({ ...rec, everyMinutes: Number(v) })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[120]">
                  {[5, 10, 15, 20, 30].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      כל {n} דקות
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {rec.preset === "every_hours" && (
              <Select
                value={String(rec.everyHours)}
                onValueChange={(v) => setRec({ ...rec, everyHours: Number(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[120]">
                  {[1, 2, 3, 4, 6, 8, 12].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      כל {n} שעות
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {rec.preset === "weekly" && (
              <Select
                value={String(rec.weekday)}
                onValueChange={(v) => setRec({ ...rec, weekday: Number(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[120]">
                  {WEEKDAY_LABELS.map((d, i) => (
                    <SelectItem key={d} value={String(i)}>
                      יום {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {rec.preset === "monthly" && (
              <Input
                type="number"
                min={1}
                max={28}
                value={rec.monthDay}
                onChange={(e) =>
                  setRec({ ...rec, monthDay: Number(e.target.value) })
                }
              />
            )}
            {rec.preset === "custom" && (
              <Input
                dir="ltr"
                value={rec.cron}
                onChange={(e) => setRec({ ...rec, cron: e.target.value })}
                placeholder="0 9 * * 0-4"
                className="font-mono"
              />
            )}
          </div>
          <p
            className={`text-xs ${cronOk ? "text-muted-foreground" : "text-destructive"}`}
          >
            {cronOk && cron
              ? `${describeCronHe(cron)} · שעון ישראל · הריצה הבאה: ${fmt(nextRun)}`
              : "תזמון לא תקין או תכוף מדי (מינימום כל 5 דקות)"}
          </p>
        </div>
      )}
    </>
  );
}
