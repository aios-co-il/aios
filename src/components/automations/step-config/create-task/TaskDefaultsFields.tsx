import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { ConfigChange, TaskActionConfig } from "./types";
import { useTaskAssignees } from "./useTaskAssignees";

interface TaskDefaultsFieldsProps {
  tenantId: string | undefined;
  configuration: TaskActionConfig;
  onConfigChange: ConfigChange;
}

/** Priority, due days and the default agency and campaigner of the new task. */
export function TaskDefaultsFields({
  tenantId,
  configuration,
  onConfigChange,
}: TaskDefaultsFieldsProps) {
  const { agencies, campaigners } = useTaskAssignees(tenantId);
  return (
    <>
      <div className="space-y-2">
        <Label className="text-right block">עדיפות (1-10)</Label>
        <Select
          value={String(configuration?.task_priority || "")}
          onValueChange={(v) => onConfigChange("task_priority", Number(v))}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר עדיפות..." />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-right block">ימים לדד-ליין</Label>
        <Input
          type="number"
          min={0}
          value={configuration?.task_due_days ?? ""}
          onChange={(e) =>
            onConfigChange(
              "task_due_days",
              e.target.value ? Number(e.target.value) : null,
            )
          }
          placeholder="למשל: 3 (ימים מרגע היצירה)"
          className="text-right"
        />
      </div>

      <div className="space-y-2">
        <Label className="text-right block">סוכנות ברירת מחדל</Label>
        <Select
          value={configuration?.default_agency_id || ""}
          onValueChange={(v) => onConfigChange("default_agency_id", v)}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר סוכנות..." />
          </SelectTrigger>
          <SelectContent>
            {agencies?.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-right block">קמפיינר ברירת מחדל</Label>
        <Select
          value={configuration?.default_campaigner_id || ""}
          onValueChange={(v) => onConfigChange("default_campaigner_id", v)}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר קמפיינר..." />
          </SelectTrigger>
          <SelectContent>
            {campaigners?.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
