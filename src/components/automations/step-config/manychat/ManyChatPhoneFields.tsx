import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ManyChatActionConfig, ManyChatConfigChange } from "./types";

const FALLBACK_PHONE_FIELDS = [
  { key: "client_phone", label: "client_phone" },
  { key: "phone", label: "phone" },
];

export function ManyChatPhoneFields({
  configuration,
  availableFields,
  onConfigChange,
}: {
  configuration: ManyChatActionConfig;
  availableFields: Array<{ key: string; label: string }>;
  onConfigChange: ManyChatConfigChange;
}) {
  const phoneMode =
    configuration?.phone_mode ||
    (configuration?.phone_field ? "field" : "contact");
  const phoneFields = availableFields.filter(
    (field) => field.key === "phone" || field.key.includes("phone"),
  );

  return (
    <div className="space-y-2">
      <Label className="block text-right">מספר נמען</Label>
      <RadioGroup
        value={phoneMode}
        onValueChange={(v) => {
          onConfigChange("phone_mode", v);
          if (v === "contact") {
            onConfigChange("phone_field", undefined);
          }
          if (v === "field" && !configuration?.phone_field) {
            onConfigChange(
              "phone_field",
              phoneFields[0]?.key || "client_phone",
            );
          }
        }}
        className="grid gap-2"
      >
        <label className="flex items-center justify-end gap-2 text-sm">
          <span>מהליד/לקוח המקושר לטריגר</span>
          <RadioGroupItem value="contact" />
        </label>
        <label className="flex items-center justify-end gap-2 text-sm">
          <span>משדה ב-payload (למשל client_phone)</span>
          <RadioGroupItem value="field" />
        </label>
      </RadioGroup>
      {phoneMode === "field" && (
        <Select
          value={configuration?.phone_field || ""}
          onValueChange={(v) => onConfigChange("phone_field", v)}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר שדה טלפון" />
          </SelectTrigger>
          <SelectContent>
            {(phoneFields.length ? phoneFields : FALLBACK_PHONE_FIELDS).map(
              (field) => (
                <SelectItem key={field.key} value={field.key}>
                  {field.label || field.key}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
