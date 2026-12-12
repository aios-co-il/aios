import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FieldOption, GreenApiConfigChange } from "./types";
import { FieldVariableButtons } from "../FieldVariableButtons";

/** The message text, with buttons that insert variables at the cursor. */
export function WaMessageTemplateField({
  value,
  availableFields,
  onConfigChange,
}: {
  value: string | undefined;
  availableFields: Array<FieldOption>;
  onConfigChange: GreenApiConfigChange;
}) {
  const [cursorPos, setCursorPos] = useState<number | null>(null);

  function insertVariable(fieldKey: string) {
    const variable = `{{${fieldKey}}}`;
    const currentValue = value || "";
    const pos = cursorPos ?? currentValue.length;
    const newValue =
      currentValue.slice(0, pos) + variable + currentValue.slice(pos);
    onConfigChange("message_template", newValue);
  }

  return (
    <div className="space-y-2">
      <Label className="text-right block">תבנית הודעה</Label>
      <Textarea
        value={value || ""}
        onChange={(e) => onConfigChange("message_template", e.target.value)}
        onSelect={(e) =>
          setCursorPos((e.target as HTMLTextAreaElement).selectionStart)
        }
        placeholder="שלום {{contact_name}}..."
        className="text-right"
        rows={4}
      />
      <FieldVariableButtons
        availableFields={availableFields}
        onInsert={insertVariable}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-xs h-6 px-2 border-primary text-primary"
          onClick={() => insertVariable("agent_output")}
        >
          🤖 תוצאת סוכן AI
        </Button>
      </FieldVariableButtons>
    </div>
  );
}
