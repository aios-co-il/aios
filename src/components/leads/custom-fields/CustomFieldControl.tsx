import type { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  LeadCustomFieldDefinition,
  LeadCustomFieldValue,
} from "@/lib/leadCustomFields";
import { CustomFieldSelect } from "./CustomFieldSelect";

/** The input type of a plain field; any other type is text. */
const INPUT_TYPE_BY_FIELD: Readonly<Record<string, string>> = {
  number: "number",
  date: "date",
  email: "email",
  phone: "tel",
};

interface CustomFieldControlProps {
  field: LeadCustomFieldDefinition;
  value: LeadCustomFieldValue | undefined;
  label: ReactNode;
  onChange: (fieldKey: string, value: LeadCustomFieldValue) => void;
}

/** One custom field with its label, in the control its type asks for. */
export function CustomFieldControl({
  field,
  value,
  label,
  onChange,
}: CustomFieldControlProps) {
  const id = `lead-custom-field-${field.id}`;

  if (field.field_type === "checkbox") {
    return (
      <div className="flex min-h-11 items-center gap-2">
        <Checkbox
          id={id}
          checked={value === true}
          onCheckedChange={(checked) =>
            onChange(field.field_key, checked === true)
          }
        />
        {label}
      </div>
    );
  }

  if (field.field_type === "textarea") {
    return (
      <div className="space-y-2 sm:col-span-2">
        {label}
        <Textarea
          id={id}
          value={String(value ?? "")}
          onChange={(event) => onChange(field.field_key, event.target.value)}
          rows={3}
          required={field.is_required}
          className="text-right"
          dir="rtl"
        />
      </div>
    );
  }

  if (field.field_type === "select") {
    return (
      <div className="space-y-2">
        {label}
        <CustomFieldSelect
          id={id}
          field={field}
          value={value}
          onChange={onChange}
        />
      </div>
    );
  }

  const inputType = INPUT_TYPE_BY_FIELD[field.field_type] ?? "text";
  return (
    <div className="space-y-2">
      {label}
      <Input
        id={id}
        type={inputType}
        value={String(value ?? "")}
        onChange={(event) => onChange(field.field_key, event.target.value)}
        required={field.is_required}
        className="text-right"
        dir={inputType === "email" ? "ltr" : "rtl"}
      />
    </div>
  );
}
