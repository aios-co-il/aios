import { Button } from "@/components/ui/button";

interface Field {
  key: string;
  label: string;
}

interface VariableButtonsProps {
  systemFields: Array<Field>;
  fbFields: Array<Field>;
  onInsert: (fieldKey: string) => void;
}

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
  fields: Array<Field>;
  onInsert: (fieldKey: string) => void;
}) {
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

/** Buttons that insert a field (system, Facebook or the agent's output). */
export function VariableButtons({
  systemFields,
  fbFields,
  onInsert,
}: VariableButtonsProps) {
  return (
    <div className="space-y-2">
      {systemFields.length > 0 && (
        <FieldGroup
          title="שדות מערכת"
          titleClass="text-muted-foreground"
          buttonClass="text-xs h-6 px-2"
          fields={systemFields}
          onInsert={onInsert}
        />
      )}
      {fbFields.length > 0 && (
        <FieldGroup
          title="שדות פייסבוק"
          titleClass="text-blue-500"
          buttonClass="text-xs h-6 px-2 border-blue-400 text-blue-600 bg-blue-50 hover:bg-blue-100"
          fields={fbFields}
          onInsert={onInsert}
        />
      )}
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
