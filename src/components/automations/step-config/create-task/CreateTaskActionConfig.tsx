import { useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { TaskDefaultsFields } from "./TaskDefaultsFields";
import type { ConfigChange, TaskActionConfig } from "./types";
import { TriggerVariableBadges } from "./TriggerVariableBadges";

interface CreateTaskActionConfigProps {
  tenantId: string | undefined;
  configuration: TaskActionConfig;
  availableFields: Array<{ key: string; label: string }>;
  onConfigChange: ConfigChange;
}

/** The "create task" action: title and notes templates, then the task's defaults. */
export function CreateTaskActionConfig({
  tenantId,
  configuration,
  availableFields,
  onConfigChange,
}: CreateTaskActionConfigProps) {
  const titleRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const [activeField, setActiveField] = useState<"title" | "notes">("title");

  function insertVariable(fieldKey: string) {
    const variable = `{{${fieldKey}}}`;
    const key =
      activeField === "title" ? "task_title_template" : "task_notes_template";
    const el = activeField === "title" ? titleRef.current : notesRef.current;
    const currentValue = configuration?.[key] || "";
    const pos = el?.selectionStart ?? currentValue.length;
    onConfigChange(
      key,
      currentValue.slice(0, pos) + variable + currentValue.slice(pos),
    );
  }

  return (
    <div className="space-y-4">
      <TriggerVariableBadges
        availableFields={availableFields}
        onInsert={insertVariable}
      />

      <div className="space-y-2">
        <Label className="text-right block">כותרת משימה</Label>
        <Input
          ref={titleRef}
          value={configuration?.task_title_template || ""}
          onChange={(e) =>
            onConfigChange("task_title_template", e.target.value)
          }
          onFocus={() => setActiveField("title")}
          placeholder="למשל: טיפול בליד {{contact_name}}"
          className="text-right"
        />
      </div>

      <div className="space-y-2">
        <Label className="text-right block">הערות</Label>
        <Textarea
          ref={notesRef}
          value={configuration?.task_notes_template || ""}
          onChange={(e) =>
            onConfigChange("task_notes_template", e.target.value)
          }
          onFocus={() => setActiveField("notes")}
          placeholder="למשל: ליצור קשר עם {{contact_name}} בטלפון {{phone}}"
          className="text-right min-h-[80px]"
        />
      </div>

      <TaskDefaultsFields
        tenantId={tenantId}
        configuration={configuration}
        onConfigChange={onConfigChange}
      />

      <div className="rounded-lg border border-dashed p-3 text-right">
        <p className="text-xs text-muted-foreground">
          💡 שיוך ליד/לקוח מתבצע אוטומטית מנתוני הטריגר. אם הטריגר מכיל ליד או
          לקוח, המשימה תשויך אליו.
        </p>
      </div>
    </div>
  );
}
