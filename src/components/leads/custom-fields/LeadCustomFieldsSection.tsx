import { Label } from "@/components/ui/label";
import type {
  LeadCustomFieldDefinition,
  LeadCustomFieldValue,
  LeadCustomFieldValues,
} from "@/lib/leadCustomFields";
import { CustomFieldControl } from "./CustomFieldControl";

interface LeadCustomFieldsSectionProps {
  fields: Array<LeadCustomFieldDefinition>;
  values: LeadCustomFieldValues;
  onChange: (fieldKey: string, value: LeadCustomFieldValue) => void;
}

/** The tenant's custom lead fields in the add and edit lead forms. */
export function LeadCustomFieldsSection({
  fields,
  values,
  onChange,
}: LeadCustomFieldsSectionProps) {
  if (fields.length === 0) {
    return null;
  }

  return (
    <div
      className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4"
      dir="rtl"
    >
      <h3 className="text-sm font-semibold">שדות מותאמים אישית</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <CustomFieldControl
            key={field.id}
            field={field}
            value={values[field.field_key]}
            onChange={onChange}
            label={
              <Label
                htmlFor={`lead-custom-field-${field.id}`}
                className="text-sm font-medium"
              >
                {field.field_label}
                {field.is_required ? " *" : ""}
              </Label>
            }
          />
        ))}
      </div>
    </div>
  );
}
