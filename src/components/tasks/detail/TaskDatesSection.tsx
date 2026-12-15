import { CalendarIcon } from "lucide-react";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { PRIORITY_BAR_LABELS, priorityBarColor } from "@/lib/taskPriority";
import { cn } from "@/lib/utils";

import { TimeSlotPicker } from "../TimeSlotPicker";
import { TaskDateField } from "./TaskDateField";
import { FRAME, normalizeDuration } from "./taskDetailModel";
import type { TaskDetailForm } from "./useTaskDetailForm";

/** Due date and time, target date, duration and priority. */
export function TaskDatesSection({ form }: { form: TaskDetailForm }) {
  const { priority } = form;
  return (
    <section className={cn(FRAME, "space-y-3 p-3")}>
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
        תאריכים ודחיפות
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <TaskDateField
          label="תאריך ביצוע"
          value={form.dueDate}
          onChange={form.setDueDate}
        />
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">שעה</Label>
          <TimeSlotPicker value={form.dueTime} onChange={form.setDueTime} />
        </div>
        <TaskDateField
          label="תאריך יעד"
          value={form.targetDate}
          onChange={form.setTargetDate}
        />
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">משך</Label>
          <Select
            value={String(normalizeDuration(form.durationMinutes))}
            onValueChange={(val) => form.setDurationMinutes(parseInt(val))}
          >
            <SelectTrigger className="h-9 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 דקות</SelectItem>
              <SelectItem value="60">שעה</SelectItem>
              <SelectItem value="90">שעה וחצי</SelectItem>
              <SelectItem value="120">שעתיים</SelectItem>
              <SelectItem value="150">שעתיים וחצי</SelectItem>
              <SelectItem value="180">3 שעות</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>דחיפות</span>
          <span
            className="font-medium"
            style={{ color: priorityBarColor(priority) }}
          >
            {priority}
          </span>
        </div>
        <div dir="ltr">
          <Slider
            dir="ltr"
            value={[priority]}
            onValueChange={([val]) => form.setPriority(val)}
            min={1}
            max={10}
            step={1}
            className="py-2"
            style={{ ["--slider-color" as string]: priorityBarColor(priority) }}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground">
            {PRIORITY_BAR_LABELS.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
