import { Button } from "@/components/ui/button";
import type { FieldOption } from "./types";

function FieldGroup({
  title,
  titleClass,
  buttonClass,
  fields,
  onInsert,
}: {
  title: string;
  titleClass: string;
  buttonClass: string;
  fields: Array<FieldOption>;
  onInsert: (fieldKey: string) => void;
}) {
  if (fields.length === 0) {
    return null;
  }
  return (
    <div className="space-y-1">
      <p className={`text-[10px] font-medium ${titleClass} text-right`}>
        {title}
      </p>
      <div className="flex flex-wrap gap-1 justify-end">
        {fields.map((field) => (
          <Button
            key={field.key}
            type="button"
            variant="outline"
            size="sm"
            className={buttonClass}
            onClick={() => onInsert(field.key)}
          >
            {field.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

const FB_BUTTON =
  "text-xs h-6 px-2 border-blue-400 text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-700 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800 dark:hover:bg-blue-950/50";

/** Buttons that insert {{field}} variables: system fields, Facebook fields and the agent's output. */
export function WaVariableButtons({
  availableFields,
  onInsert,
}: {
  availableFields: Array<FieldOption>;
  onInsert: (fieldKey: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground text-right">הכנס משתנה:</p>
      <FieldGroup
        title="שדות מערכת"
        titleClass="text-muted-foreground"
        buttonClass="text-xs h-6 px-2"
        fields={availableFields.filter((f) => !f.key.startsWith("fb_"))}
        onInsert={onInsert}
      />
      <FieldGroup
        title="שדות פייסבוק"
        titleClass="text-blue-500"
        buttonClass={FB_BUTTON}
        fields={availableFields.filter((f) => f.key.startsWith("fb_"))}
        onInsert={onInsert}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="text-xs h-6 px-2 border-primary text-primary"
        onClick={() => onInsert("agent_output")}
      >
        🤖 תוצאת סוכן AI
      </Button>
    </div>
  );
}
