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
import type { Recipient } from "./recipientTypes";

export type FieldOption = { key: string; label: string };

interface FieldSelectProps<T> {
  availableFields: Array<FieldOption>;
  value: T;
  onChange: (next: Recipient) => void;
}

/** Phone taken from a payload field: system fields, then Facebook fields. */
export function PhoneFieldSelect({
  availableFields,
  value,
  onChange,
}: FieldSelectProps<Extract<Recipient, { type: "phone_field" }>>) {
  return (
    <Select
      value={value.field}
      onValueChange={(v) => onChange({ ...value, field: v })}
    >
      <SelectTrigger className="text-right h-9">
        <SelectValue placeholder="בחר שדה..." />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel className="text-xs font-bold text-muted-foreground">
            שדות מערכת
          </SelectLabel>
          {availableFields
            .filter((f) => !f.key.startsWith("fb_"))
            .map((f) => (
              <SelectItem key={f.key} value={f.key}>
                {f.label} ({`{{${f.key}}}`})
              </SelectItem>
            ))}
        </SelectGroup>
        {availableFields.some((f) => f.key.startsWith("fb_")) && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className="text-xs font-bold text-blue-600">
                שדות פייסבוק
              </SelectLabel>
              {availableFields
                .filter((f) => f.key.startsWith("fb_"))
                .map((f) => (
                  <SelectItem
                    key={f.key}
                    value={f.key}
                    className="text-blue-700 bg-blue-50/50"
                  >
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

/** Group id taken from a payload field: the two standard ones, then group-like fields. */
export function GroupFieldSelect({
  availableFields,
  value,
  onChange,
}: FieldSelectProps<Extract<Recipient, { type: "group_field" }>>) {
  return (
    <Select
      value={value.field}
      onValueChange={(v) => onChange({ ...value, field: v })}
    >
      <SelectTrigger className="text-right h-9">
        <SelectValue placeholder="בחר שדה..." />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="group_chat_id">
          מזהה צ'אט קבוצה - מומלץ ({`{{group_chat_id}}`})
        </SelectItem>
        <SelectItem value="group_id">מזהה קבוצה ({`{{group_id}}`})</SelectItem>
        {availableFields
          .filter(
            (f) => f.key.toLowerCase().includes("group") || f.key === "chat_id",
          )
          .filter((f) => f.key !== "group_id" && f.key !== "group_chat_id")
          .map((f) => (
            <SelectItem key={f.key} value={f.key}>
              {f.label} ({`{{${f.key}}}`})
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );
}
