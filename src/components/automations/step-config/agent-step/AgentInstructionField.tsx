import { useRef } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldVariableButtons } from "../FieldVariableButtons";
import { AgentQuickTemplates } from "./AgentQuickTemplates";
import type { FieldOption } from "./types";

/** The step's instruction, with variable buttons (inserted at the cursor) and ready-made templates. */
export function AgentInstructionField({
  value,
  availableFields,
  onChange,
}: {
  value: string | undefined;
  availableFields: Array<FieldOption>;
  onChange: (instruction: string) => void;
}) {
  const instructionRef = useRef<HTMLTextAreaElement>(null);

  function insertVariable(fieldKey: string) {
    const variable = `{{${fieldKey}}}`;
    const currentValue = value || "";
    const textarea = instructionRef.current;
    const pos = textarea?.selectionStart ?? currentValue.length;
    onChange(currentValue.slice(0, pos) + variable + currentValue.slice(pos));
    // Put the cursor back right after the variable.
    setTimeout(() => {
      if (textarea) {
        const newPos = pos + variable.length;
        textarea.selectionStart = newPos;
        textarea.selectionEnd = newPos;
        textarea.focus();
      }
    }, 0);
  }

  return (
    <>
      <Label className="text-right block font-medium">
        הוראה / משימה לשלב זה
      </Label>
      <Textarea
        ref={instructionRef}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="מה הסוכן צריך לעשות? למשל: פרמט את הטלפון {{phone}} לפורמט +972..."
        className="text-right min-h-[100px]"
        rows={5}
      />
      <FieldVariableButtons
        availableFields={availableFields}
        onInsert={insertVariable}
      />
      <AgentQuickTemplates onApply={onChange} />
    </>
  );
}
