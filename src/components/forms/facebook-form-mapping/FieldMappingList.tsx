import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SYSTEM_FIELDS, type FacebookForm } from "./types";
import type { FormMappingSection } from "./useFormMappingSection";

/** One CRM-field select per question of the chosen form. */
export function FieldMappingList({
  m,
  form,
}: {
  m: FormMappingSection;
  form: FacebookForm;
}) {
  return (
    <>
      <Label className="text-base font-medium">מיפוי שדות</Label>
      <div className="grid gap-3">
        {form.fields.map((field) => (
          <div key={field.key} className="grid grid-cols-2 gap-4 items-center">
            <div className="text-sm">
              <span className="font-medium">{field.label}</span>
              <span className="text-muted-foreground text-xs mr-2">
                ({field.key})
              </span>
            </div>
            <Select
              value={m.fieldMappings[field.key] || "skip"}
              onValueChange={(value) => {
                m.setFieldMappings((prev) => ({ ...prev, [field.key]: value }));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="בחר שדה" />
              </SelectTrigger>
              <SelectContent>
                {SYSTEM_FIELDS.map((sysField) => (
                  <SelectItem key={sysField.value} value={sysField.value}>
                    {sysField.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </>
  );
}
