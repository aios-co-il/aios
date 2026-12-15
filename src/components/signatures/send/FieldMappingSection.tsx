import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getFieldLabel,
  isSignatureFieldType,
  type DocumentField,
} from "@/components/signatures/signatureFieldTypes";
import { FIELD_AUTOFILL_OPTIONS } from "./fieldMapping";
import type { FieldMappingState } from "./useFieldMapping";

interface FieldMappingSectionProps {
  documentFields: Array<DocumentField>;
  fields: FieldMappingState;
  disabled: boolean;
}

/** Per field: required or not, and which contact value fills it. */
export function FieldMappingSection({
  documentFields,
  fields,
  disabled,
}: FieldMappingSectionProps) {
  const { fieldMap, fieldRequired, fieldsOpen } = fields;
  return (
    <Collapsible
      open={fieldsOpen}
      onOpenChange={fields.setFieldsOpen}
      className="rounded-lg border p-3 min-w-0"
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 text-sm font-medium">
        <span>מיפוי שדות ({documentFields.length})</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${fieldsOpen ? "rotate-180" : ""}`}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pt-3">
        {documentFields.map((field) => (
          <div
            key={field.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center"
          >
            <span className="text-sm truncate">
              {field.label || getFieldLabel(field.type)}
            </span>
            <label className="flex items-center gap-1.5 text-xs whitespace-nowrap">
              <Checkbox
                checked={fieldRequired[field.id] === true}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  fields.setFieldRequired((current) => ({
                    ...current,
                    [field.id]: checked === true,
                  }))
                }
              />
              חובה
            </label>
            {!isSignatureFieldType(field.type) && (
              <Select
                value={fieldMap[field.id] || "none"}
                onValueChange={(value) =>
                  fields.setFieldMap((current) => ({
                    ...current,
                    [field.id]: value,
                  }))
                }
              >
                <SelectTrigger className="col-span-2 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_AUTOFILL_OPTIONS.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
