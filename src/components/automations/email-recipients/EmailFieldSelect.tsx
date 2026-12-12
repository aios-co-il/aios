import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FieldOption } from "./emailRecipientTypes";

/** Picks the dynamic field that holds the address: email fields first, then the rest. */
export function EmailFieldSelect({
  value,
  onChange,
  emailFields,
  availableFields,
}: {
  value: string;
  onChange: (field: string) => void;
  emailFields: Array<FieldOption>;
  availableFields: Array<FieldOption>;
}) {
  const otherFields = availableFields.filter(
    (f) => !emailFields.some((e) => e.key === f.key),
  );
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="text-right h-9">
        <SelectValue placeholder="בחר שדה..." />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel className="text-xs font-bold text-muted-foreground">
            שדות אימייל
          </SelectLabel>
          {emailFields.map((f) => (
            <SelectItem key={f.key} value={f.key}>
              {f.label} ({`{{${f.key}}}`})
            </SelectItem>
          ))}
        </SelectGroup>
        {otherFields.length > 0 && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className="text-xs font-bold text-muted-foreground">
                שדות נוספים
              </SelectLabel>
              {otherFields.map((f) => (
                <SelectItem key={f.key} value={f.key}>
                  {f.label} ({`{{${f.key}}}`})
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        )}
      </SelectContent>
    </Select>
  );
}
