import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  leadCustomFieldOptions,
  type LeadCustomFieldDefinition,
  type LeadCustomFieldValue,
} from "@/lib/leadCustomFields";

interface CustomFieldSelectProps {
  id: string;
  field: LeadCustomFieldDefinition;
  value: LeadCustomFieldValue | undefined;
  onChange: (fieldKey: string, value: LeadCustomFieldValue) => void;
}

/** A select field: its options in a select, or a text input when it has none. */
export function CustomFieldSelect({
  id,
  field,
  value,
  onChange,
}: CustomFieldSelectProps) {
  const options = leadCustomFieldOptions(field.options);
  if (options.length === 0) {
    return (
      <Input
        id={id}
        value={String(value ?? "")}
        onChange={(event) => onChange(field.field_key, event.target.value)}
        required={field.is_required}
        className="text-right"
        dir="rtl"
      />
    );
  }
  return (
    <Select
      value={String(value ?? "") || undefined}
      onValueChange={(nextValue) => onChange(field.field_key, nextValue)}
    >
      <SelectTrigger id={id} className="text-right">
        <SelectValue placeholder="בחר אפשרות" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
