import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MetaRadioRow } from "./MetaRadioRow";
import type {
  FieldOption,
  MetaConfigChange,
  MetaWhatsAppActionSettings,
} from "./types";

const PHONE_MODES = [
  { value: "field", id: "meta-phone-field", text: "משדה" },
  { value: "manual", id: "meta-phone-manual", text: "ידני" },
];

export function MetaPhoneTarget({
  configuration,
  availableFields,
  onConfigChange,
}: {
  configuration: MetaWhatsAppActionSettings;
  availableFields: Array<FieldOption>;
  onConfigChange: MetaConfigChange;
}) {
  const phoneMode = configuration?.phone_mode || "field";
  const phoneFields = availableFields.filter(
    (field) => field.key === "phone" || field.key.includes("phone"),
  );

  return (
    <>
      <MetaRadioRow
        label="יעד הטלפון"
        value={phoneMode}
        onChange={(value) => onConfigChange("phone_mode", value)}
        options={PHONE_MODES}
      />
      {phoneMode === "manual" ? (
        <Input
          value={configuration?.manual_phone || ""}
          onChange={(event) =>
            onConfigChange("manual_phone", event.target.value)
          }
          placeholder="9725..."
          dir="ltr"
        />
      ) : (
        <Select
          value={configuration?.phone_field || "phone"}
          onValueChange={(value) => onConfigChange("phone_field", value)}
        >
          <SelectTrigger dir="rtl">
            <SelectValue placeholder="בחרו שדה טלפון" />
          </SelectTrigger>
          <SelectContent>
            {(phoneFields.length
              ? phoneFields
              : [{ key: "phone", label: "טלפון" }]
            ).map((field) => (
              <SelectItem key={field.key} value={field.key}>
                {field.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}
